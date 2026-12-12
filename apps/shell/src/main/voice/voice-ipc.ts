/**
 * Voice dictation in the shell main process: the `voice:*` IPC the editors' composers use
 * (see packages/ui/src/voice/voice-bridge.ts), over one WhisperManager and one local
 * whisper-server process shared by every window.
 *
 * Binary: Resources/whisper/<whisper-server-platform-arch> when packaged
 * (electron-builder extraResources), apps/shell/resources/whisper/ in a source checkout
 * (tools/fetch-whisper-server.mjs puts it there). Models: <userData>/whisper-models.
 * Audio stays in memory: the WAV bytes go from IPC to the local server and are dropped.
 *
 * With the online engine chosen (and only then), the WAV goes to the one service the user
 * picked, with the user's own key, from this process (cloud-transcription.ts); nothing
 * falls back from on-device to online or the other way. Settings and keys:
 * <userData>/voice-settings.json, owner-only (voice-settings.ts).
 */
import { app, ipcMain, net, session, shell, systemPreferences, webContents } from 'electron'
import { readFileSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { join } from 'node:path'
import { PRODUCT_NAME } from '@genoffice/i18n'
import {
  VOICE_CHANNELS,
  VOICE_MAX_WAV_BYTES,
  availableVoiceEngines,
  type VoiceApiProviderView,
  type VoiceDownloadResult,
  type VoiceEngineId,
  type VoiceModelView,
  type VoiceStatus,
  type VoiceTranscribeResult,
} from '@genoffice/ui/voice-bridge'
import {
  VOICE_API_PROVIDERS,
  getVoiceApiProvider,
  isVoiceApiProviderId,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeModelId,
  transcribeWithApi,
  type CloudFetch,
} from './cloud-transcription'
import type { OnyouTranscribeResult } from './onyou-transcription'
import type { DownloadTransport, TransportResponse } from './download-utils'
import {
  apiKeyHint,
  readVoiceSettings,
  resolveApiKey,
  sanitizeShortcut,
  writeVoiceSettings,
  type VoiceSettings,
} from './voice-settings'
import { WhisperManager } from './whisper-manager'
import { recommendWhisperModel, type WhisperRecommendation } from './model-recommendation'
import { getWhisperModelInfo, isWhisperModelId, type WhisperModelInfo } from './whisper-models'
import { WhisperServerManager, whisperServerBinaryName } from './whisper-server'

/**
 * Catalog fields the model list carries beyond VoiceModelView, for pickers that group the
 * models and link to their Hugging Face pages.
 */
type VoiceModelCatalogView = VoiceModelView &
  Pick<
    WhisperModelInfo,
    | 'group'
    | 'hfPageUrl'
    | 'quantization'
    | 'params'
    | 'minRamGb'
    | 'fileName'
    | 'sha256'
    | 'expectedSizeBytes'
    | 'summaryEn'
    | 'summaryKo'
  >

/** a loaded model holds hundreds of MB; give it back when dictation pauses */
const IDLE_STOP_MS = 10 * 60 * 1000

/**
 * Electron's net follows redirects and applies the system proxy. Like upstream, model
 * downloads use their own in-memory partition with the HTTP cache off, so hundreds of MB
 * never land in the browsing cache and no app cookies go along.
 */
const electronTransport: DownloadTransport = (url, headers) => {
  const request = net.request({
    url,
    method: 'GET',
    session: session.fromPartition('voice-model-downloads', { cache: false }),
    useSessionCookies: false,
  })
  for (const [name, value] of Object.entries(headers)) request.setHeader(name, value)
  const response = new Promise<TransportResponse>((resolve, reject) => {
    request.on('response', (res) => {
      resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: res as unknown as TransportResponse['body'],
      })
    })
    request.on('error', reject)
  })
  request.end()
  return { response, abort: () => request.abort() }
}

function binaryCandidates(): string[] {
  const name = whisperServerBinaryName()
  return app.isPackaged
    ? [join(process.resourcesPath, 'whisper', name)]
    : // dev and unpacked runs: the app path is apps/shell in the monorepo layout
      [join(app.getAppPath(), 'resources', 'whisper', name)]
}

function settingsPath(): string {
  return join(app.getPath('userData'), 'voice-settings.json')
}

/** the AI settings file, read only to reuse a saved OpenAI key */
function readAiSettingsFile(): unknown {
  return JSON.parse(readFileSync(join(app.getPath('userData'), 'ai-settings.json'), 'utf8'))
}

/**
 * Online requests go through their own in-memory session: no app cookies, no HTTP cache
 * (the audio never lands on disk), and the system proxy still applies.
 */
const cloudFetch: CloudFetch = (url, init) =>
  session
    .fromPartition('voice-transcription', { cache: false })
    .fetch(url, { ...init, body: init.body as BodyInit, credentials: 'omit' })

/**
 * The Onyou AI engine, when the shell has it: offered while the relay is configured,
 * usable while signed in, and the relay call (onyou-transcription.ts). Absent = the engine
 * stays hidden.
 */
export interface VoiceOnyouEngine {
  /** the relay is configured: the settings list the engine, signed in or not */
  offered(): boolean
  /** signed in: dictation can run */
  available(): boolean
  transcribe(wav: Uint8Array, language: string | null): Promise<OnyouTranscribeResult>
}

/** the model to recommend here for the current UI language */
function currentRecommendation(lang: () => string): WhisperRecommendation {
  return recommendWhisperModel(lang(), {
    platform: process.platform,
    arch: process.arch,
    totalMemBytes: totalmem(),
    cpuCores: availableParallelism(),
  })
}

export function registerVoiceIpc(
  onyou?: VoiceOnyouEngine,
  options: { readonly lang?: () => string } = {},
): { dispose: () => void; shortcut: () => string; reapStaleServer: () => void } {
  const lang = options.lang ?? (() => 'en')
  const engines = (): VoiceEngineId[] =>
    onyou?.offered() ? ['onyou', ...availableVoiceEngines()] : availableVoiceEngines()
  const serverManager = new WhisperServerManager({
    binaryCandidates,
    pidFile: () => join(app.getPath('userData'), 'whisper-server.pid'),
  })
  const manager = new WhisperManager({
    modelsDir: () => join(app.getPath('userData'), 'whisper-models'),
    serverManager,
    transport: electronTransport,
    userAgent: `${PRODUCT_NAME.replace(/\s+/g, '')}/${app.getVersion()}`,
  })
  let settingsCache: VoiceSettings | null = null
  const settings = () => (settingsCache ??= readVoiceSettings(settingsPath()))
  const updateSettings = (patch: Partial<VoiceSettings>) => {
    settingsCache = { ...settings(), ...patch }
    writeVoiceSettings(settingsPath(), settingsCache)
  }
  const selectedModel = () => settings().model
  let idleTimer: ReturnType<typeof setTimeout> | null = null

  const armIdleStop = () => {
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      idleTimer = null
      if (!manager.isBusy) void manager.stopServer()
    }, IDLE_STOP_MS)
    idleTimer.unref?.()
  }

  const status = async (): Promise<VoiceStatus> => {
    const recommendation = currentRecommendation(lang)
    const models: VoiceModelCatalogView[] = (await manager.listWhisperModels()).map((m) => {
      const info = getWhisperModelInfo(m.model)
      return {
        id: m.model,
        name: info.name,
        descriptionKey: info.descriptionKey,
        tierKey: info.tierKey,
        sizeMb: info.sizeMb,
        group: info.group,
        hfPageUrl: info.hfPageUrl,
        quantization: info.quantization,
        params: info.params,
        minRamGb: info.minRamGb,
        fileName: info.fileName,
        sha256: info.sha256,
        expectedSizeBytes: info.expectedSizeBytes,
        summaryEn: info.summaryEn,
        summaryKo: info.summaryKo,
        recommended: m.model === recommendation.model,
        downloaded: m.downloaded,
        isDownloading: m.isDownloading,
        downloadProgress: m.downloadProgress,
        downloadedBytes: m.downloadedBytes,
        totalBytes: m.totalBytes,
      }
    })
    const current = settings()
    const providers: VoiceApiProviderView[] = VOICE_API_PROVIDERS.map((p) => {
      const key = resolveApiKey(current, p.id, readAiSettingsFile)
      return {
        id: p.id,
        label: p.label,
        defaultModel: p.defaultModel,
        suggestedModels: p.suggestedModels,
        needsBaseUrl: p.id === 'custom',
        keyOptional: p.keyOptional === true,
        keyPlaceholder: p.keyPlaceholder,
        hasKey: key.source !== null,
        keySource: key.source,
        // only for a key saved here; the AI settings key is not echoed to the editors
        keyHint: key.source === 'voice' ? apiKeyHint(key.key) : '',
        reusesAiKey: p.reusesAiKey === 'openai',
      }
    })
    return {
      serverAvailable: serverManager.isAvailable(),
      platform: process.platform,
      selectedModel: selectedModel(),
      models,
      engine: current.engine,
      engines: engines(),
      api: {
        provider: current.apiProvider,
        model: current.apiModels[current.apiProvider] ?? '',
        baseUrl: current.customBaseUrl,
        providers,
      },
      recommendation: { language: recommendation.language, device: recommendation.device },
      ...(onyou?.offered() ? { onyou: { signedIn: onyou.available() } } : {}),
      ...(current.shortcut ? { shortcut: current.shortcut } : {}),
    }
  }

  const broadcast = (payload: unknown) => {
    for (const wc of webContents.getAllWebContents()) {
      if (!wc.isDestroyed()) wc.send(VOICE_CHANNELS.progress, payload)
    }
  }

  ipcMain.handle(VOICE_CHANNELS.status, () => status())

  ipcMain.handle(VOICE_CHANNELS.setModel, async (_e, id: unknown) => {
    if (isWhisperModelId(id)) updateSettings({ model: id })
    return status()
  })

  ipcMain.handle(VOICE_CHANNELS.setEngine, async (_e, engine: unknown) => {
    if ((engines() as unknown[]).includes(engine)) {
      updateSettings({ engine: engine as VoiceSettings['engine'] })
    }
    return status()
  })

  ipcMain.handle(VOICE_CHANNELS.setApiConfig, async (_e, patch: unknown) => {
    const p = (patch && typeof patch === 'object' ? patch : {}) as Record<string, unknown>
    const next: Partial<VoiceSettings> = {}
    if (isVoiceApiProviderId(p.provider)) next.apiProvider = p.provider
    const provider = next.apiProvider ?? settings().apiProvider
    if (typeof p.model === 'string') {
      // the default is stored as empty, so a retired default never sticks in the file
      const model = sanitizeModelId(p.model)
      const apiModels = { ...settings().apiModels }
      if (model && model !== getVoiceApiProvider(provider).defaultModel) apiModels[provider] = model
      else delete apiModels[provider]
      next.apiModels = apiModels
    }
    if (typeof p.baseUrl === 'string') {
      const base = sanitizeBaseUrl(p.baseUrl)
      if (base !== null) next.customBaseUrl = base
    }
    updateSettings(next)
    return status()
  })

  ipcMain.handle(VOICE_CHANNELS.setApiKey, async (_e, provider: unknown, key: unknown) => {
    const clean = sanitizeApiKey(key)
    if (isVoiceApiProviderId(provider) && clean !== null) {
      const apiKeys = { ...settings().apiKeys }
      if (clean) apiKeys[provider] = clean
      else delete apiKeys[provider]
      updateSettings({ apiKeys })
    }
    return status()
  })

  ipcMain.handle(VOICE_CHANNELS.setShortcut, async (_e, shortcut: unknown) => {
    // '' or anything unusable stores the default
    updateSettings({ shortcut: sanitizeShortcut(shortcut) })
    return status()
  })

  ipcMain.handle(VOICE_CHANNELS.download, async (_e, id: unknown): Promise<VoiceDownloadResult> => {
    if (!isWhisperModelId(id)) return { ok: false, code: 'failed' }
    try {
      await manager.downloadWhisperModel(id, (event) =>
        broadcast({
          model: id,
          percentage: event.percentage,
          downloadedBytes: event.downloaded_bytes ?? 0,
          totalBytes: event.total_bytes ?? getWhisperModelInfo(id).expectedSizeBytes,
          done: event.type === 'complete',
        }),
      )
      return { ok: true }
    } catch (error) {
      const code = (error as { code?: string }).code
      broadcast({ model: id, percentage: 0, downloadedBytes: 0, totalBytes: 0, done: true })
      if (code === 'DOWNLOAD_CANCELLED') return { ok: false, code: 'cancelled' }
      if (code === 'ERR_MODEL_INTEGRITY' || code === 'ERR_FILE_TOO_SMALL')
        return { ok: false, code: 'integrity' }
      if (code === 'ERR_DISK_SPACE') return { ok: false, code: 'disk' }
      if (code === 'DOWNLOAD_IN_PROGRESS') return { ok: false, code: 'busy' }
      console.warn('[voice] model download failed:', (error as Error).message)
      return { ok: false, code: 'failed' }
    }
  })

  ipcMain.handle(VOICE_CHANNELS.cancelDownload, () => {
    manager.cancelDownload()
  })

  ipcMain.handle(VOICE_CHANNELS.deleteModel, async (_e, id: unknown) => {
    if (isWhisperModelId(id)) await manager.deleteWhisperModel(id)
    return status()
  })

  ipcMain.handle(
    VOICE_CHANNELS.transcribe,
    async (_e, wav: unknown, options: unknown): Promise<VoiceTranscribeResult> => {
      // structured clone delivers the renderer's Uint8Array; accept any binary shape
      const bytes =
        wav instanceof ArrayBuffer
          ? new Uint8Array(wav)
          : ArrayBuffer.isView(wav)
            ? new Uint8Array(wav.buffer, wav.byteOffset, wav.byteLength)
            : null
      if (!bytes || bytes.length === 0 || bytes.length > VOICE_MAX_WAV_BYTES) {
        return { ok: false, code: 'bad-audio' }
      }
      const language = (options as { language?: unknown } | null)?.language
      const hint =
        typeof language === 'string' && /^[a-z]{2,3}$|^auto$/.test(language) ? language : null
      const current = settings()
      if (current.engine === 'onyou') {
        // the Onyou AI choice outlives a sign-out; dictation then asks to sign in again
        if (!onyou?.offered() || !onyou.available()) return { ok: false, code: 'auth' }
        const result = await onyou.transcribe(bytes, hint === 'auto' ? null : hint)
        if (!result.ok && result.code !== 'no-speech') {
          console.warn(
            `[voice] onyou transcription failed: ${result.code}${result.status ? ` (HTTP ${result.status})` : ''}`,
          )
        }
        if (result.ok) return result
        return {
          ok: false,
          code: result.code,
          ...(result.chargedUnits !== undefined ? { chargedUnits: result.chargedUnits } : {}),
        }
      }
      if (current.engine === 'api') {
        const provider = getVoiceApiProvider(current.apiProvider)
        const result = await transcribeWithApi(
          {
            provider,
            model: current.apiModels[provider.id] ?? '',
            baseUrl: current.customBaseUrl,
            apiKey: resolveApiKey(current, provider.id, readAiSettingsFile).key,
            wav: bytes,
            language: hint === 'auto' ? null : hint,
          },
          cloudFetch,
        )
        // the provider, code and status only: never the key, the audio or the body
        if (!result.ok && result.code !== 'no-speech') {
          console.warn(
            `[voice] ${provider.id} transcription failed: ${result.code}${result.status ? ` (HTTP ${result.status})` : ''}`,
          )
        }
        return result.ok ? result : { ok: false, code: result.code }
      }
      try {
        const result = await manager.transcribeLocalWhisper(bytes, {
          model: selectedModel(),
          language: hint,
        })
        return result.success ? { ok: true, text: result.text } : { ok: false, code: 'no-speech' }
      } catch (error) {
        const code = (error as { code?: string }).code
        if (code === 'NO_SERVER') return { ok: false, code: 'no-server' }
        if (code === 'NO_MODEL') return { ok: false, code: 'no-model' }
        if ((error as Error).message.includes('16 kHz mono'))
          return { ok: false, code: 'bad-audio' }
        console.warn('[voice] transcription failed:', (error as Error).message)
        return { ok: false, code: 'failed' }
      } finally {
        armIdleStop()
      }
    },
  )

  ipcMain.handle(VOICE_CHANNELS.micAccess, async () => {
    if (process.platform !== 'darwin') return true
    if (systemPreferences.getMediaAccessStatus('microphone') === 'granted') return true
    return systemPreferences.askForMediaAccess('microphone')
  })

  ipcMain.handle(VOICE_CHANNELS.openMicSettings, async () => {
    const url =
      process.platform === 'darwin'
        ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone'
        : process.platform === 'win32'
          ? 'ms-settings:privacy-microphone'
          : null
    if (url) await shell.openExternal(url)
  })

  return {
    dispose: () => {
      if (idleTimer) clearTimeout(idleTimer)
      manager.cancelDownload()
      serverManager.killNow()
      for (const channel of Object.values(VOICE_CHANNELS)) {
        if (channel !== VOICE_CHANNELS.progress && channel !== VOICE_CHANNELS.shortcutPressed)
          ipcMain.removeHandler(channel)
      }
    },
    /** the stored dictation shortcut ('' = the default), for the editor key forwarding */
    shortcut: () => settings().shortcut,
    /**
     * Kill a speech server a crashed earlier run left behind (it holds its model's memory).
     * Only the instance holding the single-instance lock may call this: a second launch
     * would otherwise kill the running app's live server.
     */
    reapStaleServer: () => void serverManager.reapStale(),
  }
}
