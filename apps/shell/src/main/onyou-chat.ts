import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, ipcMain } from 'electron'
import type { AgentMessage } from '@genoffice/agent-core'
import {
  AiTimeoutError,
  onyouTierFor,
  OnyouNoticeError,
  OnyouRelayRejectedError,
  streamOpenAiCompatible,
  type AiTokenUsage,
  type OnyouRelayStream,
} from '@genoffice/ai-provider'
import {
  ONYOU_CHANNELS,
  ONYOU_TIERS,
  ONYOU_UNITS_PER_CREDIT,
  type OnyouDisclosure,
  type OnyouTier,
} from '@genoffice/ui/onyou-ai'
import { onyouT, type OnyouAiStringKey } from '@genoffice/ui/strings-onyou-ai'
import { getUiLang } from '@genoffice/i18n'
import type { OnyouAccount } from './onyou-ai-ipc'
import type { OnyouSession } from './onyou-ai-session'
import type { OnyouTurnLedger } from './onyou-turns'

/**
 * Onyou AI chat: the streamer the shell installs for the 'onyou' provider
 * (setOnyouRelayStream), plus the catalog and disclosure channels.
 *
 * Every request carries the session bearer, the app/install headers and its
 * own Idempotency-Key. The relay caps output at 4,096 tokens and takes text
 * only. A request the relay refuses before running it (402 for credits it
 * cannot hold, 429 for too many in flight on the account) charged nothing and
 * is retried once, shortly, under a fresh key: when the Home chat hands work
 * to several editors at once, their requests share one wallet and one
 * concurrency limit. A second refusal fails that request; the ledger notes it
 * so the conductor reports that document as short of credits.
 */

/** the relay's per-request output ceiling */
export const ONYOU_MAX_OUTPUT_TOKENS = 4096
/** longest wait before the one retry of a refused request */
export const ONYOU_RETRY_MAX_MS = 3_000
const ONYOU_RETRY_DEFAULT_MS = 1_500

export const ONYOU_SHORT_OF_CREDITS = 'not enough Onyou Office credits for this document'
export const ONYOU_BUSY = 'Onyou was busy with other requests for this document; try again'

export interface OnyouStreamDeps {
  account: Pick<OnyouAccount, 'base' | 'session' | 'refreshBalance' | 'announce'>
  /** X-Onyou-Client and X-Onyou-Install */
  headers(): Record<string, string>
  ledger: OnyouTurnLedger
  /** the relay's tiers for this session */
  catalog(access: string, signal?: AbortSignal): Promise<OnyouTier[]>
  /** the user approved the current processor disclosure for this account */
  disclosureApproved(session: OnyouSession): Promise<boolean>
  /** the relay sells credits now; decides whether a credits refusal may suggest adding some */
  billingOpen(session: OnyouSession): Promise<boolean>
  /** test seams */
  stream?: typeof streamOpenAiCompatible
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
  newKey?: () => string
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(done, ms)
    function done() {
      signal.removeEventListener('abort', stop)
      resolve()
    }
    function stop() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', stop, { once: true })
  })
}

/** the relay takes text only; attached images stay on this computer */
function textOnly(messages: AgentMessage[]): AgentMessage[] {
  return messages.map((message) =>
    message.role === 'user' && message.images?.length
      ? { role: 'user', text: message.text }
      : message,
  )
}

const notice = (
  key: OnyouAiStringKey,
  code?: OnyouNoticeError['code'],
  cause?: unknown,
  params?: Record<string, string>,
) => new OnyouNoticeError(onyouT(getUiLang(), key, params), code, { cause })

/**
 * A credits refusal. The relay holds the most a request could cost, so it can
 * refuse while credits are left: Advanced and Best then point to Standard as
 * long as the balance covers its typical task.
 */
async function creditsNotice(
  deps: OnyouStreamDeps,
  session: OnyouSession,
  tier: OnyouTier,
  tiers: readonly OnyouTier[],
  cause: unknown,
): Promise<OnyouNoticeError> {
  const units = (await deps.account.refreshBalance())?.units ?? 0
  const standard = tiers.find(({ id }) => id === 'fast')
  if (
    (tier.id === 'balanced' || tier.id === 'best') &&
    standard &&
    units > 0 &&
    units >= standard.typicalEditCredits * ONYOU_UNITS_PER_CREDIT
  ) {
    const lang = getUiLang()
    return notice('noticeCreditsTier', 'credits', cause, {
      tier: onyouT(lang, tier.id === 'best' ? 'tierBest' : 'tierBalanced'),
      standard: onyouT(lang, 'tierFast'),
    })
  }
  if (await deps.billingOpen(session).catch(() => false)) {
    return notice('noticeCreditsBuy', 'credits', cause)
  }
  return notice(units > 0 ? 'noticeCreditsLow' : 'noticeCredits', 'credits', cause)
}

/**
 * What the user reads when a request fails: an ended session (401, 403) asks
 * for sign-in, and everything but another 4xx (a request the relay finds
 * invalid) or a timeout, which the apps word themselves, is an outage.
 */
function noticeFor(error: unknown): unknown {
  if (error instanceof OnyouNoticeError || error instanceof AiTimeoutError) return error
  const message = error instanceof Error ? error.message : String(error)
  if (/^HTTP 40[13]\b/.test(message)) return notice('noticeSignIn', undefined, error)
  if (/^HTTP 4\d\d\b/.test(message)) return error
  return notice('noticeUnreachable', 'network', error)
}

export function createOnyouRelayStream(deps: OnyouStreamDeps): OnyouRelayStream {
  const run = createStream(deps)
  return async (...args) => {
    try {
      await run(...args)
    } catch (error) {
      // the caller tells a stop by its own signal
      throw args[5].signal.aborted ? error : noticeFor(error)
    }
  }
}

function createStream(deps: OnyouStreamDeps): OnyouRelayStream {
  const stream = deps.stream ?? streamOpenAiCompatible
  const sleep = deps.sleep ?? abortableSleep
  const newKey = deps.newKey ?? randomUUID
  return async (config, system, messages, tools, maxTokens, cb) => {
    const base = deps.account.base
    const session = deps.account.session()
    if (!base || !session) throw notice('noticeSignIn')
    if (!(await deps.disclosureApproved(session))) {
      // Home asks before sending; this holds for every other caller
      throw notice('noticeAgree')
    }
    const catalogSignal = AbortSignal.any([cb.signal, AbortSignal.timeout(12_000)])
    const tiers = await deps.catalog(session.accessToken, catalogSignal)
    // Standard unless Advanced or Best was picked (no saved tier, or a saved Auto, runs as Standard)
    const tierId = onyouTierFor(config.model)
    const tier = tiers.find(({ id }) => id === tierId)
    if (!tier) throw notice('noticeUnreachable', 'network')
    if (deps.account.session()?.accessToken !== session.accessToken) {
      throw notice('noticeSignIn')
    }
    const turnId = deps.ledger.resolveTurn({
      requestId: newKey(),
      turnId: cb.turnId,
      ...(cb.senderId !== undefined ? { senderId: cb.senderId } : {}),
    })
    deps.ledger.begin(turnId, cb.senderId)
    let usage: AiTokenUsage | undefined
    let refused = false
    try {
      for (let attempt = 0; ; attempt++) {
        let started = false
        try {
          await stream(
            base + '/v1',
            { apiKey: session.accessToken, model: tier.id === 'auto' ? 'auto' : tier.models[0]! },
            system,
            textOnly(messages),
            tools,
            Math.min(maxTokens, ONYOU_MAX_OUTPUT_TOKENS),
            {
              ...cb,
              onDelta: (text) => {
                started = true
                cb.onDelta(text)
              },
              onToolCall: (call) => {
                started = true
                cb.onToolCall(call)
              },
              onUsage: (value) => {
                usage = value
                cb.onUsage?.(value)
              },
            },
            {
              relayBilling: true,
              omitTemperature: true,
              echoReasoning: false,
              headers: { ...deps.headers(), 'Idempotency-Key': newKey() },
            },
          )
          return
        } catch (error) {
          if (!(error instanceof OnyouRelayRejectedError) || started || cb.signal.aborted) {
            throw error
          }
          if (attempt === 0) {
            await sleep(
              Math.min(error.retryAfterMs ?? ONYOU_RETRY_DEFAULT_MS, ONYOU_RETRY_MAX_MS),
              cb.signal,
            )
            continue
          }
          refused = true
          deps.ledger.noteShortfall(
            cb.senderId,
            error.reason === 'credits' ? ONYOU_SHORT_OF_CREDITS : ONYOU_BUSY,
            // the stopped card says about what the work needs: the tier's typical edit
            error.reason === 'credits'
              ? Math.round(tier.typicalEditCredits * ONYOU_UNITS_PER_CREDIT)
              : undefined,
          )
          if (error.reason === 'busy') throw notice('noticeBusy', 'overloaded', error)
          throw await creditsNotice(deps, session, tier, tiers, error)
        }
      }
    } finally {
      const balance = await deps.account.refreshBalance()
      deps.ledger.end(turnId, {
        chargedUnits: usage?.chargedUnits,
        refused,
        balanceUnits: balance?.units ?? null,
        senderId: cb.senderId,
      })
      deps.account.announce()
    }
  }
}

/** Catalog and disclosure channels, and the streamer wired to them. */
export function registerOnyouChat(
  account: OnyouAccount,
  ledger: OnyouTurnLedger,
  headers: () => Record<string, string>,
): OnyouRelayStream {
  const approvalFile = (accountId: string) => {
    const key = createHash('sha256')
      .update(JSON.stringify([account.base, accountId]))
      .digest('hex')
    return join(app.getPath('userData'), 'onyou-ai-disclosure-' + key)
  }
  let catalogCache: { session: string; expiresAt: number; value: OnyouTier[] } | undefined
  let disclosureCache:
    { expiresAt: number; value: OnyouDisclosure['processors']; fingerprint: string } | undefined

  async function catalog(access: string, signal?: AbortSignal): Promise<OnyouTier[]> {
    if (catalogCache?.session === access && catalogCache.expiresAt > Date.now())
      return catalogCache.value
    const response = await account.request('/v1/models', signal ? { signal } : {}, access)
    if (!response.ok) return []
    const source = (await response.json()).tiers
    if (!Array.isArray(source)) return []
    const value = ONYOU_TIERS.flatMap((id) => {
      const row = source.find((entry) => entry?.id === id)
      if (
        !row ||
        typeof row.typical_edit_credits !== 'number' ||
        !Number.isFinite(row.typical_edit_credits) ||
        row.typical_edit_credits < 0 ||
        !Array.isArray(row.models)
      )
        return []
      const models = row.models.filter(
        (model: unknown): model is string =>
          typeof model === 'string' &&
          /^[a-z0-9._/-]{1,100}$/i.test(model) &&
          !/^(google[./:-]|gemini-)/i.test(model),
      )
      return models.length ? [{ id, typicalEditCredits: row.typical_edit_credits, models }] : []
    })
    catalogCache = { session: access, expiresAt: Date.now() + 30_000, value }
    return value
  }

  async function disclosure() {
    if (disclosureCache && disclosureCache.expiresAt > Date.now()) return disclosureCache
    const response = await account.request('/v1/meta/processors')
    if (!response.ok) throw new Error('Onyou disclosure is unavailable.')
    const data = await response.json()
    if (!Array.isArray(data.processors)) throw new Error('Onyou disclosure is unavailable.')
    const processors: unknown[] = data.processors
    const value = processors
      .flatMap((raw) => {
        if (!raw || typeof raw !== 'object') return []
        const processor = raw as Record<string, unknown>
        if (
          typeof processor.name !== 'string' ||
          processor.name.length > 120 ||
          typeof processor.region !== 'string' ||
          !Array.isArray(processor.purposes) ||
          !processor.purposes.some((purpose) => purpose === 'chat' || purpose === 'relay')
        )
          return []
        return [{ name: processor.name, region: processor.region }]
      })
      .sort(
        (left, right) =>
          left.name.localeCompare(right.name) || left.region.localeCompare(right.region),
      )
    if (!value.length) throw new Error('Onyou disclosure is unavailable.')
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([account.base, value]))
      .digest('hex')
    disclosureCache = { expiresAt: Date.now() + 20_000, value, fingerprint }
    return disclosureCache
  }

  const revisionOf = (access: string, fingerprint: string) =>
    createHash('sha256')
      .update(JSON.stringify([access, fingerprint]))
      .digest('hex')

  const approved = (accountId: string, fingerprint: string) => {
    try {
      return readFileSync(approvalFile(accountId), 'utf-8') === fingerprint
    } catch {
      return false
    }
  }

  ipcMain.handle(ONYOU_CHANNELS.catalog, () => {
    const session = account.session()
    return session ? catalog(session.accessToken).catch(() => []) : []
  })
  ipcMain.handle(ONYOU_CHANNELS.disclosure, async (): Promise<OnyouDisclosure> => {
    const session = account.session()
    if (!session) return { approved: false, revision: '', processors: [] }
    const notice = await disclosure()
    return {
      approved: approved(session.accountId, notice.fingerprint),
      revision: revisionOf(session.accessToken, notice.fingerprint),
      processors: notice.value,
    }
  })
  ipcMain.handle(ONYOU_CHANNELS.approveDisclosure, async (_event, revision: unknown) => {
    const session = account.session()
    if (!session || typeof revision !== 'string') return false
    const notice = await disclosure()
    if (
      account.session()?.accessToken !== session.accessToken ||
      revision !== revisionOf(session.accessToken, notice.fingerprint)
    )
      return false
    writeFileSync(approvalFile(session.accountId), notice.fingerprint, { mode: 0o600 })
    return true
  })
  ipcMain.handle(ONYOU_CHANNELS.turnUsage, (_event, turnId: unknown) =>
    typeof turnId === 'string' ? ledger.get(turnId) : null,
  )

  return createOnyouRelayStream({
    account,
    headers,
    ledger,
    catalog,
    disclosureApproved: async (session) =>
      approved(session.accountId, (await disclosure()).fingerprint),
    billingOpen: async (session) => {
      const response = await account.request('/billing/products', {}, session.accessToken)
      return response.ok && (await response.json()).available === true
    },
  })
}
