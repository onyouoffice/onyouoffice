import { createHash, randomBytes } from 'node:crypto'
import { app, ipcMain, shell, webContents } from 'electron'
import {
  ONYOU_CHANNELS,
  type OnyouAccountState,
  type OnyouBalance,
  type OnyouDeleteResult,
  type OnyouDeviceState,
  type OnyouSignIn,
} from '@genoffice/ui/onyou-ai'
import {
  clearOnyouAiSession,
  readOnyouAiSession,
  saveOnyouAiSession,
  type OnyouSession,
} from './onyou-ai-session'
import { pollOnyouDevice } from './onyou-device'
import type { OnyouRelayClient } from './onyou-relay'

/**
 * The Onyou AI account in the main process: device sign-in (start, poll,
 * cancel), sign-out, and the wallet balance. The session token is sealed in
 * userData (onyou-ai-session.ts) and never reaches a renderer; renderers see
 * OnyouAccountState through the `onyou:*` channels.
 */
export interface OnyouAccount {
  readonly base: string | undefined
  request: OnyouRelayClient['request']
  session(): OnyouSession | null
  refreshBalance(): Promise<OnyouBalance | null>
  /** tell every renderer the account changed */
  announce(): void
}

const providerEndpoints = {
  google: 'https://accounts.google.com/o/oauth2/v2/auth',
  apple: 'https://appleid.apple.com/auth/authorize',
} as const

export function registerOnyouAiIpc(relay: OnyouRelayClient, allowLoopback: boolean): OnyouAccount {
  const base = relay.base
  const request = relay.request
  const userData = () => app.getPath('userData')
  const session = (): OnyouSession | null =>
    base ? readOnyouAiSession(userData(), base, allowLoopback) : null
  let device: OnyouDeviceState = { status: 'idle' }
  let pending: AbortController | null = null
  let balanceRequest: Promise<OnyouBalance | null> | undefined

  const announce = () => {
    for (const contents of webContents.getAllWebContents()) {
      if (!contents.isDestroyed()) contents.send(ONYOU_CHANNELS.changed)
    }
  }
  const setDevice = (state: OnyouDeviceState) => {
    device = state
    announce()
  }
  const cancel = () => {
    pending?.abort()
    pending = null
    setDevice({ status: 'idle' })
  }
  const revoke = (access: string) => {
    void request('/auth/logout', { method: 'POST' }, access).catch(() => undefined)
  }
  function refreshBalance(): Promise<OnyouBalance | null> {
    if (balanceRequest) return balanceRequest
    const account = session()
    if (!account) return Promise.resolve(null)
    const read = async () => {
      try {
        const response = await request('/v1/balance', {}, account.accessToken)
        if (session()?.accessToken !== account.accessToken) return null
        if (response.status === 401) {
          clearOnyouAiSession(userData())
          setDevice({ status: 'idle' })
          return null
        }
        if (!response.ok) return null
        const data = await response.json()
        if (
          session()?.accessToken !== account.accessToken ||
          !Number.isSafeInteger(data.balance_units)
        )
          return null
        return {
          units: data.balance_units,
          freeUnits: Number.isSafeInteger(data.free_credit_units) ? data.free_credit_units : null,
          freeExpiresAt:
            typeof data.free_credit_expires_at === 'number'
              ? data.free_credit_expires_at * 1000
              : null,
        }
      } catch {
        return null
      }
    }
    balanceRequest = read().finally(() => {
      balanceRequest = undefined
    })
    return balanceRequest
  }

  ipcMain.handle(ONYOU_CHANNELS.state, async (): Promise<OnyouAccountState> => {
    const balance = await refreshBalance()
    const current = session()
    return {
      available: !!base,
      signedIn: !!current,
      account: current ? { method: current.method ?? null, email: current.email ?? '' } : null,
      balance,
      device,
    }
  })
  ipcMain.handle(ONYOU_CHANNELS.cancel, cancel)
  ipcMain.handle(ONYOU_CHANNELS.signOut, () => {
    const account = session()
    clearOnyouAiSession(userData())
    cancel()
    if (account) revoke(account.accessToken)
  })
  // DELETE /v1/account: the relay erases the account and its sessions; a
  // relay without the call answers 404/405 and nothing changes here
  ipcMain.handle(ONYOU_CHANNELS.deleteAccount, async (): Promise<OnyouDeleteResult> => {
    const account = session()
    if (!account) return 'error'
    try {
      const response = await request('/v1/account', { method: 'DELETE' }, account.accessToken)
      await response.body?.cancel().catch(() => {})
      if (response.status === 404 || response.status === 405) return 'unavailable'
      if (!response.ok) return 'error'
    } catch {
      return 'error'
    }
    if (session()?.accessToken === account.accessToken) clearOnyouAiSession(userData())
    cancel()
    return 'ok'
  })
  ipcMain.handle(ONYOU_CHANNELS.signIn, async (_event, raw: OnyouSignIn) => {
    if (!base || session() || pending) return
    if (!raw || !['google', 'apple', 'email'].includes(raw.method)) return
    const method = raw.method
    const email = method === 'email' && typeof raw.email === 'string' ? raw.email.trim() : undefined
    if (method === 'email' && (!email || email.length > 254)) return
    const operation = new AbortController()
    pending = operation
    setDevice({ status: 'starting' })
    try {
      // Apple returns through the relay with PKCE; Google and email pair a device code
      const verifier = method === 'apple' ? randomBytes(32).toString('base64url') : undefined
      const response = await request(verifier ? '/v1/auth/apple' : '/auth/device', {
        method: 'POST',
        body: JSON.stringify(
          verifier
            ? { code_challenge: createHash('sha256').update(verifier).digest('base64url') }
            : { method, email },
        ),
        signal: AbortSignal.any([operation.signal, AbortSignal.timeout(12_000)]),
      })
      if (pending !== operation) return
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        if (pending === operation)
          setDevice({
            status: data?.error?.code === 'age_restricted' ? 'restricted' : 'error',
          })
        return
      }
      const data = await response.json()
      if (pending !== operation) return
      if (
        typeof data.device_code !== 'string' ||
        typeof data.user_code !== 'string' ||
        !/^\d{6}$/.test(data.user_code) ||
        !Number.isInteger(data.interval) ||
        data.interval < 1 ||
        !Number.isInteger(data.expires_in) ||
        data.expires_in < 1 ||
        data.expires_in > 900
      )
        throw new Error()
      const expiresAt = Date.now() + data.expires_in * 1000
      if (method !== 'email') {
        // only the identity provider's own page opens in the browser
        if (typeof data.verification_url !== 'string') throw new Error()
        const url = new URL(data.verification_url)
        if (url.origin + url.pathname !== providerEndpoints[method] || url.username || url.password)
          throw new Error()
        await shell.openExternal(url.href)
      }
      if (pending !== operation) return
      setDevice({ status: 'waiting', method, code: data.user_code, expiresAt })
      const outcome = await pollOnyouDevice({
        expiresAt,
        intervalMs: data.interval * 1000,
        signal: operation.signal,
        revoke,
        exchange: () =>
          request('/auth/token', {
            method: 'POST',
            body: JSON.stringify({ device_code: data.device_code, code_verifier: verifier }),
          }),
      })
      if (pending !== operation || outcome.status === 'cancelled') return
      if (outcome.status === 'approved') {
        try {
          const address = email ?? outcome.email
          saveOnyouAiSession(userData(), {
            baseUrl: base,
            accountId: outcome.accountId,
            accessToken: outcome.accessToken,
            expiresAt: outcome.expiresAt,
            method,
            ...(address && { email: address }),
          })
        } catch (error) {
          revoke(outcome.accessToken)
          throw error
        }
      }
      setDevice({ status: outcome.status })
    } catch {
      if (pending === operation) setDevice({ status: 'error' })
    } finally {
      if (pending === operation) pending = null
    }
  })
  return { request, session, refreshBalance, announce, base }
}
