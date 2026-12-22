import { app, session, webContents } from 'electron'
import { ONYOU_AI_ENABLED, ONYOU_AI_RELAY_URL } from '@genoffice/i18n'
import { setOnyouRelayStream } from '@genoffice/ai-provider'
import { ONYOU_CHANNELS, type OnyouDocumentKind } from '@genoffice/ui/onyou-ai'
import { ONYOU_AI_DEV } from './onyou-ai-dev'
import { registerOnyouAiIpc } from './onyou-ai-ipc'
import { registerOnyouBilling } from './onyou-billing'
import { registerOnyouChat } from './onyou-chat'
import { createOnyouRelayClient, onyouInstallId, onyouRelayBaseUrl } from './onyou-relay'
import { OnyouTurnLedger } from './onyou-turns'
import { transcribeWithOnyou } from './voice/onyou-transcription'
import type { VoiceOnyouEngine } from './voice/voice-ipc'

/**
 * Onyou AI in the shell main process, behind ONYOU_AI_ENABLED. With the switch off nothing here runs: no channels, no streamer,
 * no voice engine, no install id. With it on but no relay address, the
 * account reports `available: false` and every request fails as unavailable.
 *
 * Relay address: ONYOU_AI_RELAY_URL in @genoffice/i18n; unpackaged builds may
 * override it with the ONYOU_AI_RELAY_URL environment variable, and only
 * they may use a loopback http:// relay (a local development relay).
 */
export interface OnyouAiMain {
  /** per-turn credit totals; the conductor reads a sender's latest turn and shortfalls */
  ledger: OnyouTurnLedger
  voice: VoiceOnyouEngine
}

export function registerOnyouAi(deps: {
  /** an editor view's running hosted instruction's chat turn */
  hostedTurn(senderId: number): string | undefined
  /** the document an editor view shows, for the receipt's per-document rows */
  describeSender?(senderId: number): { name: string; kind: OnyouDocumentKind } | undefined
}): OnyouAiMain | null {
  if (!ONYOU_AI_ENABLED) return null
  const allowLoopback = !app.isPackaged
  const configured = (!app.isPackaged && process.env.ONYOU_AI_RELAY_URL) || ONYOU_AI_RELAY_URL
  const base = onyouRelayBaseUrl(configured, allowLoopback)
  const relay = createOnyouRelayClient({
    base,
    appVersion: app.getVersion(),
    installId: () => onyouInstallId(app.getPath('userData')),
  })
  const ledger = new OnyouTurnLedger({
    hostedTurn: deps.hostedTurn,
    ...(deps.describeSender && { describeSender: deps.describeSender }),
    onChange: (usage) => {
      for (const contents of webContents.getAllWebContents()) {
        if (!contents.isDestroyed()) contents.send(ONYOU_CHANNELS.turnUsageChanged, usage)
      }
    },
  })
  const account = registerOnyouAiIpc(relay, allowLoopback)
  setOnyouRelayStream(registerOnyouChat(account, ledger, relay.headers))
  // the development demo's checkout page is served by the loopback relay itself
  registerOnyouBilling(account, undefined, ONYOU_AI_DEV && base ? [new URL(base).origin] : [])

  // dictation audio goes through its own in-memory session: no cookies, no cache
  const voiceFetch = (url: string, init: RequestInit) =>
    session
      .fromPartition('voice-transcription', { cache: false })
      .fetch(url, { ...init, credentials: 'omit' })
  const voice: VoiceOnyouEngine = {
    // the production relay has no transcription route yet; only the demo relay does
    offered: () => ONYOU_AI_DEV && !!base,
    available: () => !!base && !!account.session(),
    async transcribe(wav, language) {
      const current = account.session()
      if (!base || !current) return { ok: false, code: 'auth' }
      const result = await transcribeWithOnyou({
        base,
        accessToken: current.accessToken,
        headers: relay.headers(),
        wav,
        language,
        fetch: voiceFetch,
      })
      void account.refreshBalance().finally(() => account.announce())
      return result
    },
  }
  return { ledger, voice }
}
