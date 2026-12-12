// IPC for the subscription connection card. The renderer sends a provider id
// and an action name only; paths and models come from the stored settings.
import { app, ipcMain, shell, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { defaultAiSettings, resolveAiSettings, sanitizeAiSettings } from '@genoffice/ai-provider'
import { shutdownAntigravityProcesses } from '@genoffice/ai-provider/antigravity'
import {
  SUBSCRIPTION_CHANNELS,
  isSubscriptionProvider,
  type SubscriptionEvent,
  type SubscriptionProvider,
  type SubscriptionResult,
  type SubscriptionStatus,
} from '../../shared/ai-subscription-api'
import { createSubscriptionService } from './subscription-service'

export interface SubscriptionIpcOptions {
  /** the raw stored ai-settings.json (parsed), `{}` when absent */
  readStoredSettings(): unknown
  /** open Settings › AI Model on this provider's card */
  openConnect(provider: SubscriptionProvider): void
}

interface Job {
  sender: WebContents
  controller: AbortController
  browserUrl?: string
}

function fromMainFrame(event: IpcMainInvokeEvent): boolean {
  return !event.sender.isDestroyed() && event.senderFrame === event.sender.mainFrame
}

export function registerSubscriptionIpc(options: SubscriptionIpcOptions): void {
  const stored = (provider: SubscriptionProvider) => {
    const settings = sanitizeAiSettings(
      resolveAiSettings(options.readStoredSettings(), defaultAiSettings()),
    )
    const config = settings?.providers[provider]
    return {
      ...(config?.cliPath ? { cliPath: config.cliPath } : {}),
      ...(config?.model ? { model: config.model } : {}),
    }
  }

  const service = createSubscriptionService({
    stored,
    openExternal: (url) => shell.openExternal(url),
    clientVersion: app.getVersion(),
  })

  const jobs = new Map<SubscriptionProvider, Job>()
  const shutdown = new AbortController()
  app.once('before-quit', () => {
    shutdown.abort()
    for (const job of jobs.values()) job.controller.abort()
    // never leave a sign-in, probe or chat agy (or its workers) running after quit
    shutdownAntigravityProcesses()
  })
  const begin = (provider: SubscriptionProvider, sender: WebContents) => {
    const controller = new AbortController()
    const job: Job = { sender, controller }
    const gone = () => controller.abort()
    sender.once('destroyed', gone)
    jobs.set(provider, job)
    return {
      job,
      signal: AbortSignal.any([controller.signal, shutdown.signal]),
      end() {
        sender.removeListener('destroyed', gone)
        if (jobs.get(provider) === job) jobs.delete(provider)
      },
    }
  }
  const send = (sender: WebContents, event: SubscriptionEvent) => {
    if (!sender.isDestroyed()) sender.send(SUBSCRIPTION_CHANNELS.event, event)
  }
  const cancelled = (signal: AbortSignal): SubscriptionResult =>
    signal.aborted ? { ok: false, code: 'cancelled' } : { ok: false, code: 'failed' }

  ipcMain.handle(
    SUBSCRIPTION_CHANNELS.status,
    async (event, provider: unknown): Promise<SubscriptionStatus> => {
      if (!fromMainFrame(event) || !isSubscriptionProvider(provider)) return { state: 'error' }
      return service.status(provider, shutdown.signal)
    },
  )

  ipcMain.handle(
    SUBSCRIPTION_CHANNELS.connect,
    async (event, provider: unknown): Promise<SubscriptionResult> => {
      if (!fromMainFrame(event) || !isSubscriptionProvider(provider)) {
        return { ok: false, code: 'failed' }
      }
      if (jobs.has(provider)) return { ok: false, code: 'busy' }
      const { job, signal, end } = begin(provider, event.sender)
      try {
        return await service.connect(provider, {
          signal,
          stage: (stage) => send(event.sender, { provider, stage }),
          browserUrl: (url) => {
            job.browserUrl = url
          },
        })
      } catch {
        return cancelled(signal)
      } finally {
        end()
        send(event.sender, { provider, stage: 'done' })
      }
    },
  )

  ipcMain.handle(
    SUBSCRIPTION_CHANNELS.action,
    async (event, provider: unknown, action: unknown): Promise<SubscriptionResult> => {
      if (!fromMainFrame(event) || !isSubscriptionProvider(provider)) {
        return { ok: false, code: 'failed' }
      }
      const active = jobs.get(provider)
      if (action === 'cancel' || action === 'browser') {
        if (active?.sender !== event.sender) return { ok: false, code: 'failed' }
        if (action === 'cancel') {
          active.controller.abort()
          return { ok: true }
        }
        if (!active.browserUrl) return { ok: false, code: 'failed' }
        return shell.openExternal(active.browserUrl).then(
          () => ({ ok: true }) as const,
          () => ({ ok: false, code: 'failed' }) as const,
        )
      }
      if (action !== 'logout') return { ok: false, code: 'failed' }
      if (active) return { ok: false, code: 'busy' }
      const { signal, end } = begin(provider, event.sender)
      try {
        return await service.logout(provider, signal)
      } catch {
        return cancelled(signal)
      } finally {
        end()
      }
    },
  )

  ipcMain.handle(
    SUBSCRIPTION_CHANNELS.test,
    async (event, provider: unknown): Promise<SubscriptionResult> => {
      if (!fromMainFrame(event) || !isSubscriptionProvider(provider)) {
        return { ok: false, code: 'failed' }
      }
      try {
        return await service.test(provider, shutdown.signal)
      } catch {
        return { ok: false, code: 'failed' }
      }
    },
  )

  ipcMain.handle(SUBSCRIPTION_CHANNELS.open, (_event, provider: unknown) => {
    if (isSubscriptionProvider(provider)) options.openConnect(provider)
  })
}
