// IPC for the free ways to connect an AI: local servers (Ollama, LM Studio)
// detected on loopback, and OpenRouter sign-in (OAuth PKCE) that stores a key
// exactly like a pasted one. Registered once from registerAiIpc.
import { ipcMain, shell } from 'electron'
import {
  AI_PROVIDERS,
  defaultAiSettings,
  resolveAiSettings,
  sanitizeAiSettings,
  withProviderPicked,
  type AiSettings,
} from '@genoffice/ai-provider'
import { LOCAL_AI_SERVERS, pickFreeModel, type LocalAiKind } from '@genoffice/ai-provider/browser'
import { listCustomModels } from '@genoffice/ai-provider/custom-models'
import { detectLocalModels } from '@genoffice/ai-provider/local-models'
import {
  OPENROUTER_API_BASE,
  OpenRouterSignInError,
  cancelOpenRouterSignIn,
  signInWithOpenRouter,
} from '@genoffice/ai-provider/openrouter-oauth'

export interface FreeAiIpcDeps {
  /** the raw stored ai-settings.json (already parsed), `{}` when absent */
  readStoredSettings(): unknown
  /** write through the same atomic, owner-only path as ai:set-settings */
  writeSettings(settings: AiSettings): void
  broadcastSettingsChanged(): void
}

export type OpenRouterSignInResult =
  | { ok: true; model?: string }
  | { ok: false; code: 'timeout' | 'denied' | 'state' | 'exchange' | 'cancelled' | 'failed' }

export function registerFreeAiIpc(deps: FreeAiIpcDeps): void {
  ipcMain.handle('ai:local-models', () => detectLocalModels())

  // fixed official download pages only; the renderer names the server, never a URL
  ipcMain.handle('ai:local-download', (_event, kind: unknown) => {
    const info = typeof kind === 'string' ? LOCAL_AI_SERVERS[kind as LocalAiKind] : undefined
    if (info) void shell.openExternal(info.downloadUrl).catch(() => undefined)
  })

  ipcMain.handle(
    'ai:openrouter-sign-in',
    async (_event, input: unknown): Promise<OpenRouterSignInResult> => {
      const useFree = (input as { useFree?: unknown } | null)?.useFree === true
      let key: string
      try {
        key = await signInWithOpenRouter({ openExternal: (url) => shell.openExternal(url) })
      } catch (err) {
        return { ok: false, code: err instanceof OpenRouterSignInError ? err.code : 'failed' }
      }
      const current = resolveAiSettings(deps.readStoredSettings(), defaultAiSettings())
      const previous = current.providers.openrouter ?? { apiKey: '', model: '' }
      let model: string | undefined
      if (useFree) {
        // the account's own routable catalog (keyed /models/user) decides the free pick;
        // the shipped list (which carries a `:free` id) stands in when it cannot answer
        model =
          pickFreeModel(await listCustomModels(OPENROUTER_API_BASE, key)) ??
          pickFreeModel({
            models: AI_PROVIDERS.find((meta) => meta.id === 'openrouter')?.models ?? [],
            defaultModel: '',
          })
      }
      // the key is stored either way; only the one-click free setup changes the
      // provider and model (Settings keeps its own unsaved selection)
      const next = sanitizeAiSettings({
        // the one-click setup is the user's own pick of a provider
        ...(model ? withProviderPicked(current) : current),
        ...(model ? { provider: 'openrouter' as const } : {}),
        providers: {
          ...current.providers,
          openrouter: { ...previous, apiKey: key, ...(model ? { model } : {}) },
        },
      })
      if (!next) return { ok: false, code: 'failed' }
      deps.writeSettings(next)
      deps.broadcastSettingsChanged()
      // a free setup that found no free model must not report success on a paid default
      if (useFree && !model) return { ok: false, code: 'failed' }
      return { ok: true, ...(model ? { model } : {}) }
    },
  )

  ipcMain.handle('ai:openrouter-sign-in-cancel', () => cancelOpenRouterSignIn())
}
