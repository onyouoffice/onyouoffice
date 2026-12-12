/**
 * Voice dictation bridge between the editors' renderers and the shell main process.
 *
 * Node-free on purpose: each app's sandboxed preload imports createVoiceBridge and exposes
 * it as `window.onyouVoice`; the shell main process registers the `voice:*` handlers once
 * (apps/shell/src/main/voice/voice-ipc.ts). Model ids, WAV bytes and the online-service
 * choice cross IPC; never file paths. API keys go one way only: the renderer may hand a
 * typed key to main (setApiKey), and main only answers whether a key is there and its last
 * four characters, so a saved key can be recognised.
 */

export const VOICE_CHANNELS = {
  status: 'voice:status',
  setModel: 'voice:set-model',
  download: 'voice:download',
  cancelDownload: 'voice:cancel-download',
  deleteModel: 'voice:delete-model',
  transcribe: 'voice:transcribe',
  micAccess: 'voice:mic-access',
  openMicSettings: 'voice:open-mic-settings',
  progress: 'voice:download-progress',
  setEngine: 'voice:set-engine',
  setApiConfig: 'voice:set-api-config',
  setApiKey: 'voice:set-api-key',
  setShortcut: 'voice:set-shortcut',
  /** main → shell renderer: the dictation shortcut was pressed in a document editor */
  shortcutPressed: 'voice:shortcut-pressed',
} as const

/**
 * Where speech becomes text, in the order the settings list them. `onyou` is the slot
 * reserved for Onyou AI (our own credits); it stays unavailable, and hidden, until that
 * service exists. `local` is whisper.cpp on this computer, `api` an online service
 * reached with the user's own key.
 */
export const VOICE_ENGINES = [
  { id: 'onyou', available: false },
  { id: 'local', available: true },
  { id: 'api', available: true },
] as const satisfies readonly { id: string; available: boolean }[]

export type VoiceEngineId = (typeof VOICE_ENGINES)[number]['id']

/** the engines the settings show, in their order */
export function availableVoiceEngines(): VoiceEngineId[] {
  return VOICE_ENGINES.filter((e) => e.available).map((e) => e.id)
}

/** An online transcription service as the settings show it. Never carries a key. */
export interface VoiceApiProviderView {
  readonly id: string
  /** brand name; empty for the custom endpoint, whose label is a voice string */
  readonly label: string
  readonly defaultModel: string
  /** model ids the service lists today; the field stays free text */
  readonly suggestedModels: readonly string[]
  /** the user supplies the server address (custom endpoint) */
  readonly needsBaseUrl: boolean
  /** a key is optional (a self-hosted server may need none) */
  readonly keyOptional: boolean
  readonly keyPlaceholder: string
  /** a key is set for this service, here or in AI settings */
  readonly hasKey: boolean
  /** where that key comes from: saved for voice, or reused from the AI settings */
  readonly keySource: 'voice' | 'ai-settings' | null
  /** a key saved for voice: its last four characters ('' for other keys or a short one) */
  readonly keyHint?: string
  /** an OpenAI key saved in the AI settings is used when no voice key is saved */
  readonly reusesAiKey?: boolean
}

export interface VoiceApiStatus {
  readonly provider: string
  /** the model the user typed; empty means the service's default model */
  readonly model: string
  /** server address for the custom endpoint */
  readonly baseUrl: string
  readonly providers: readonly VoiceApiProviderView[]
}

/** what setApiConfig may change; absent fields keep their value */
export interface VoiceApiConfigPatch {
  readonly provider?: string
  readonly model?: string
  readonly baseUrl?: string
}

/** 16 kHz mono PCM16 WAV; ten minutes is far past a dictation and caps what IPC carries. */
export const VOICE_MAX_WAV_BYTES = 10 * 60 * 16000 * 2 + 44

/** a recording stops on its own here, just inside VOICE_MAX_WAV_BYTES, and is transcribed */
export const VOICE_MAX_RECORDING_MS = (10 * 60 - 10) * 1000

export interface VoiceModelView {
  readonly id: string
  readonly name: string
  /** key into VOICE_STRINGS */
  readonly descriptionKey: string
  /** key into VOICE_STRINGS: Fast, Balanced or Best (the picker leads with the name instead) */
  readonly tierKey: string
  readonly sizeMb: number
  /** the model picked for this computer and language (one per list) */
  readonly recommended: boolean
  readonly downloaded: boolean
  readonly isDownloading: boolean
  readonly downloadProgress: number
  readonly downloadedBytes: number
  readonly totalBytes: number
  /** picker section: primary models first, lightweight ones folded (inferred when absent) */
  readonly group?: VoiceModelGroup
  /** the model's page on Hugging Face (the detail view links there) */
  readonly hfPageUrl?: string
  /** e.g. 'Q5', 'Q8', 'FP16' */
  readonly quantization?: string
  /** parameter count as shown, e.g. '809M' */
  readonly params?: string
  /** memory the model wants while it runs, in GB */
  readonly minRamGb?: number
  readonly fileName?: string
  /** hex SHA-256 the download is checked against */
  readonly sha256?: string
  /** exact file size; the size badge prefers it over sizeMb */
  readonly expectedSizeBytes?: number
  /** one-line descriptions from main; the picker falls back to descriptionKey */
  readonly summaryEn?: string
  readonly summaryKo?: string
}

export type VoiceModelGroup = 'primary' | 'lightweight'

/** the small and older whisper.cpp models, folded under the primary ones */
const LIGHTWEIGHT_MODEL_IDS: ReadonlySet<string> = new Set([
  'tiny',
  'base',
  'small',
  'small-q5',
  'medium-q5',
])

/** the model's picker section: its own `group`, else lightweight for the small models */
export function whisperModelGroup(model: Pick<VoiceModelView, 'id' | 'group'>): VoiceModelGroup {
  return model.group ?? (LIGHTWEIGHT_MODEL_IDS.has(model.id) ? 'lightweight' : 'primary')
}

export interface VoiceStatus {
  /** whisper-server is present for this platform */
  readonly serverAvailable: boolean
  readonly platform: string
  readonly selectedModel: string
  readonly models: readonly VoiceModelView[]
  readonly engine: VoiceEngineId
  /** engines the settings offer, in order */
  readonly engines: readonly VoiceEngineId[]
  readonly api: VoiceApiStatus
  /** why the recommended model was picked: for this language, on this kind of computer */
  readonly recommendation?: { readonly language: string; readonly device: 'mac' | 'pc' }
  /** the Onyou credits engine, present while it is offered (`onyou` in engines) */
  readonly onyou?: { readonly signedIn: boolean }
  /** the dictation shortcut as stored (dictation-shortcut.ts); absent = the default */
  readonly shortcut?: string
}

export type VoiceDownloadResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: 'cancelled' | 'integrity' | 'disk' | 'busy' | 'failed' }

export type VoiceTranscribeResult =
  /** chargedUnits: Onyou AI wallet units the recording cost (10,000 = 1 credit) */
  | { readonly ok: true; readonly text: string; readonly chargedUnits?: number }
  | {
      readonly ok: false
      readonly code: VoiceLocalFailure | VoiceApiFailure
      /** Onyou AI: a charge the relay confirmed although the text was lost */
      readonly chargedUnits?: number
    }

export type VoiceLocalFailure = 'no-server' | 'no-model' | 'no-speech' | 'bad-audio' | 'failed'

/** why an online service did not return text */
export type VoiceApiFailure =
  | 'no-key'
  | 'no-url'
  | 'auth'
  | 'denied'
  | 'quota'
  | 'rate-limit'
  | 'model'
  | 'too-large'
  | 'bad-request'
  | 'unavailable'
  | 'timeout'
  | 'network'
  | 'endpoint'

export interface VoiceDownloadProgress {
  readonly model: string
  readonly percentage: number
  readonly downloadedBytes: number
  readonly totalBytes: number
  readonly done: boolean
}

export interface VoiceBridge {
  status(): Promise<VoiceStatus>
  setModel(id: string): Promise<VoiceStatus>
  download(id: string): Promise<VoiceDownloadResult>
  cancelDownload(): Promise<void>
  deleteModel(id: string): Promise<VoiceStatus>
  transcribe(wav: Uint8Array, options?: { language?: string }): Promise<VoiceTranscribeResult>
  /** macOS asks for microphone access here; other platforms answer true */
  requestMicAccess(): Promise<boolean>
  openMicSettings(): Promise<void>
  onDownloadProgress(listener: (progress: VoiceDownloadProgress) => void): () => void
  setEngine(engine: VoiceEngineId): Promise<VoiceStatus>
  setApiConfig(patch: VoiceApiConfigPatch): Promise<VoiceStatus>
  /** saves a key for one service in main; an empty key removes it */
  setApiKey(provider: string, key: string): Promise<VoiceStatus>
  /** saves the dictation shortcut; '' or an unusable combo restores the default */
  setShortcut(shortcut: string): Promise<VoiceStatus>
  /** the shell asks the chat composer to start or stop dictation */
  onShortcutPressed(listener: () => void): () => void
}

/** The slice of Electron's ipcRenderer the bridge needs. */
export interface VoiceIpcRenderer {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>
  on(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
  removeListener(channel: string, listener: (event: unknown, ...args: unknown[]) => void): unknown
}

export function createVoiceBridge(ipc: VoiceIpcRenderer): VoiceBridge {
  const c = VOICE_CHANNELS
  return {
    status: () => ipc.invoke(c.status) as Promise<VoiceStatus>,
    setModel: (id) => ipc.invoke(c.setModel, id) as Promise<VoiceStatus>,
    download: (id) => ipc.invoke(c.download, id) as Promise<VoiceDownloadResult>,
    cancelDownload: () => ipc.invoke(c.cancelDownload) as Promise<void>,
    deleteModel: (id) => ipc.invoke(c.deleteModel, id) as Promise<VoiceStatus>,
    transcribe: (wav, options) =>
      ipc.invoke(c.transcribe, wav, options ?? {}) as Promise<VoiceTranscribeResult>,
    requestMicAccess: () => ipc.invoke(c.micAccess) as Promise<boolean>,
    openMicSettings: () => ipc.invoke(c.openMicSettings) as Promise<void>,
    setEngine: (engine) => ipc.invoke(c.setEngine, engine) as Promise<VoiceStatus>,
    setApiConfig: (patch) => ipc.invoke(c.setApiConfig, patch) as Promise<VoiceStatus>,
    setApiKey: (provider, key) => ipc.invoke(c.setApiKey, provider, key) as Promise<VoiceStatus>,
    setShortcut: (shortcut) => ipc.invoke(c.setShortcut, shortcut) as Promise<VoiceStatus>,
    onShortcutPressed: (listener) => {
      const handler = () => listener()
      ipc.on(c.shortcutPressed, handler)
      return () => {
        ipc.removeListener(c.shortcutPressed, handler)
      }
    },
    onDownloadProgress: (listener) => {
      const handler = (_event: unknown, progress: unknown) =>
        listener(progress as VoiceDownloadProgress)
      ipc.on(c.progress, handler)
      return () => {
        ipc.removeListener(c.progress, handler)
      }
    },
  }
}

/** The bridge a preload exposed, or null where voice is not wired (web previews, tests). */
export function getVoiceBridge(): VoiceBridge | null {
  if (typeof window === 'undefined') return null
  const bridge = (window as unknown as { onyouVoice?: VoiceBridge }).onyouVoice
  return bridge ?? null
}
