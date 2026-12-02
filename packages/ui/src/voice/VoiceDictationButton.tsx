import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import type { Lang } from '@genoffice/i18n'
import { useDismissablePopover, useEscapeToClose } from '../popover-dismiss'
import { LiveWaveform } from './LiveWaveform'
import { LocalWhisperPicker } from './LocalWhisperPicker'
import { MicPermissionWarning } from './MicPermissionWarning'
import {
  ApiTranscriptionSettings,
  OnyouTranscriptionSettings,
  VoiceEngineSwitch,
  apiNotReady,
  apiProviderName,
} from './VoiceEngineSettings'
import {
  effectiveDictationShortcut,
  formatDictationShortcut,
  isMacPlatform,
  keyInputFromEvent,
  matchDictationShortcut,
  parseDictationShortcut,
  serializeDictationShortcut,
} from './dictation-shortcut'
import { voiceT, type VoiceStringKey } from './strings-voice'
import { useAudioRecording, type DictationFailure } from './use-audio-recording'
import type { VoiceBridge, VoiceDownloadProgress, VoiceStatus } from './voice-bridge'

/** a press held at least this long is hold-to-talk: releasing it stops */
const HOLD_TO_TALK_MS = 400

type Panel = 'setup' | 'settings' | 'mic' | null

const FAILURE_KEY: Record<Exclude<DictationFailure, 'mic' | 'no-model'>, VoiceStringKey> = {
  'no-server': 'errNoServer',
  'no-speech': 'errNoSpeech',
  'bad-audio': 'errFailed',
  failed: 'errFailed',
  'no-key': 'errNoKey',
  'no-url': 'errNoUrl',
  auth: 'errAuth',
  denied: 'errDenied',
  quota: 'errQuota',
  'rate-limit': 'errRateLimit',
  model: 'errModel',
  'too-large': 'errTooLarge',
  'bad-request': 'errBadRequest',
  unavailable: 'errUnavailable',
  timeout: 'errTimeout',
  network: 'errNetwork',
  endpoint: 'errEndpoint',
}

const DOWNLOAD_ERROR_KEY: Record<string, VoiceStringKey> = {
  integrity: 'errIntegrity',
  disk: 'errDisk',
  failed: 'errDownload',
}

function IconMic({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden
    >
      <rect x="5.6" y="1.8" width="4.8" height="8" rx="2.4" />
      <path d="M3.4 7.6a4.6 4.6 0 0 0 9.2 0M8 12.2v2" />
    </svg>
  )
}

/** keep in sync with `.ai-voice-pop` width in voice-dictation.css */
const VOICE_POP_WIDTH = 300

/** Settings changed the dictation shortcut: composers in this window re-read it */
export const VOICE_SHORTCUT_CHANGED_EVENT = 'onyou-voice-shortcut-changed'

/**
 * Waveform bars for a composer footer this wide: the full strip on a wide composer, fewer
 * bars in a narrow chat column, so the footer stays on one line while recording.
 */
export function waveBarsForFooter(width: number): number {
  if (width <= 0 || width >= 400) return 24
  if (width >= 330) return 12
  return 8
}

/** the composer is on screen: not on a hidden Home behind a document, not under a dialog */
function composerOnScreen(el: HTMLElement | null): boolean {
  if (!el || !el.isConnected) return false
  const visible = el.checkVisibility
    ? el.checkVisibility({ visibilityProperty: true })
    : el.getClientRects().length > 0
  if (!visible) return false
  const modal = el.ownerDocument.querySelector('[aria-modal="true"]')
  return !modal || modal.contains(el)
}

/**
 * The AI composer's dictation control: a mic button (click to start and stop, or hold to
 * talk), a live waveform while it listens, and a popover for the first model download,
 * model choice, the online-service choice and microphone problems. Transcription runs
 * locally through the shell's whisper-server by default; only when the user picks an online
 * service (or Onyou credits) does the shell send the audio there. The transcript goes to
 * onTranscript. onSignIn opens the host's Onyou sign-in; without it the Onyou choice points
 * to Settings instead.
 */
export function VoiceDictationButton({
  bridge,
  lang,
  disabled = false,
  shortcut = false,
  onFocusComposer,
  onTranscript,
  onSignIn,
}: {
  readonly bridge: VoiceBridge
  readonly lang: Lang
  readonly disabled?: boolean
  /**
   * this button answers the dictation shortcut (dictation-shortcut.ts) and shows it in its
   * tip; only the shell's chat composer sets it, the editors' AI panels do not
   */
  readonly shortcut?: boolean
  /** puts the caret in the composer before shortcut-started dictation */
  readonly onFocusComposer?: (() => void) | undefined
  readonly onTranscript: (text: string) => void
  readonly onSignIn?: (() => void) | undefined
}) {
  const [status, setStatus] = useState<VoiceStatus | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [notice, setNotice] = useState<VoiceStringKey | null>(null)
  const [progress, setProgress] = useState<VoiceDownloadProgress | null>(null)
  const groupRef = useRef<HTMLDivElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const [popStyle, setPopStyle] = useState<CSSProperties>({})
  const pressRef = useRef<{ at: number; started: boolean } | null>(null)
  const [waveBars, setWaveBars] = useState(24)

  const refresh = useCallback(async () => {
    try {
      const next = await bridge.status()
      setStatus(next)
      return next
    } catch {
      return null
    }
  }, [bridge])

  useEffect(() => {
    void refresh()
    return bridge.onDownloadProgress((p) => {
      setProgress(p)
      if (p.done) void refresh()
    })
  }, [bridge, refresh])

  // signing in to Onyou elsewhere changes what the Onyou choice needs
  useEffect(() => {
    const onyou = (window as { onyouAi?: { onChange(listener: () => void): () => void } }).onyouAi
    return onyou?.onChange(() => void refresh())
  }, [refresh])

  const openPanel = useCallback((next: Panel) => {
    const rect = groupRef.current?.getBoundingClientRect()
    // the composer sits at the panel bottom: open upwards, pinned to the right edge,
    // shifted right when a panel docked at the window's left edge would cut it off
    if (rect) {
      const fit = window.innerWidth - VOICE_POP_WIDTH - 8
      setPopStyle({
        right: Math.max(8, Math.min(window.innerWidth - rect.right, fit)),
        bottom: window.innerHeight - rect.top + 6,
      })
    }
    setPanel(next)
  }, [])

  const close = useCallback(() => {
    setPanel(null)
    setNotice(null)
  }, [])
  useDismissablePopover(panel !== null, close, {
    inside: () => [groupRef.current, popRef.current],
    escape: true,
  })

  const recording = useAudioRecording({
    bridge,
    language: 'auto',
    onTranscript: (text) => {
      setNotice(null)
      onTranscript(text)
    },
    onFailure: (failure) => {
      if (failure === 'mic') {
        openPanel('mic')
        return
      }
      if (failure === 'no-model') {
        void refresh()
        openPanel('setup')
        return
      }
      setNotice(
        failure === 'auth' && status?.engine === 'onyou' ? 'errOnyouSignIn' : FAILURE_KEY[failure],
      )
      openPanel(failure === 'no-server' ? 'setup' : 'settings')
      // a key or address may have changed in another window
      void refresh()
    },
    onLimitReached: () => {
      setNotice('recordingLimit')
      openPanel('settings')
    },
  })

  useEscapeToClose(recording.isRecording, () => {
    recording.cancelRecording()
  })

  const selected = status?.models.find((m) => m.id === status.selectedModel) ?? null
  const isApi = status?.engine === 'api'
  const isOnyou = status?.engine === 'onyou'
  const isLocal = !isApi && !isOnyou
  const ready =
    status?.engine === 'api'
      ? apiNotReady(status) === null
      : status?.engine === 'onyou'
        ? status.onyou?.signedIn === true
        : !!status?.serverAvailable && !!selected?.downloaded

  /**
   * Make sure the chosen engine can run: an online service needs its key (and address),
   * on-device needs a downloaded model. Returns false and opens the panel when it cannot.
   */
  const ensureReady = useCallback(async (): Promise<boolean> => {
    const current = status ?? (await refresh())
    if (!current) return false
    if (current.engine === 'onyou') {
      if (current.onyou?.signedIn) return true
      setNotice('errOnyouSignIn')
      openPanel('settings')
      return false
    }
    if (current.engine === 'api') {
      const missing = apiNotReady(current)
      if (!missing) return true
      setNotice(missing)
      openPanel('settings')
      return false
    }
    if (!current.serverAvailable) {
      setNotice('errNoServer')
      openPanel('setup')
      return false
    }
    const chosen = current.models.find((m) => m.id === current.selectedModel)
    if (chosen?.downloaded) return true
    // the chosen model is missing but another one is on disk: use that one
    const fallback = current.models.find((m) => m.downloaded)
    if (fallback) {
      setStatus(await bridge.setModel(fallback.id))
      return true
    }
    setNotice(null)
    openPanel('setup')
    return false
  }, [bridge, status, refresh, openPanel])

  const download = useCallback(
    async (id: string) => {
      setNotice(null)
      setProgress({ model: id, percentage: 0, downloadedBytes: 0, totalBytes: 0, done: false })
      void refresh()
      const result = await bridge.download(id)
      const next = await refresh()
      if (result.ok) {
        if (next && next.selectedModel !== id) setStatus(await bridge.setModel(id))
      } else if (result.code !== 'cancelled') {
        setNotice(DOWNLOAD_ERROR_KEY[result.code] ?? 'errDownload')
      }
    },
    [bridge, refresh],
  )

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || disabled) return
    // keep the caret where it is in the textarea
    e.preventDefault()
    if (recording.isRecording || recording.isPreparing) {
      pressRef.current = null
      void recording.stopRecording()
      return
    }
    if (recording.isProcessing) return
    pressRef.current = { at: performance.now(), started: false }
    void (async () => {
      if (!(await ensureReady())) {
        pressRef.current = null
        return
      }
      setPanel(null)
      if (pressRef.current) pressRef.current.started = true
      await recording.startRecording()
    })()
  }

  /** Enter/Space on the focused button and the shortcut: start, or stop a running one */
  const toggle = useCallback(() => {
    if (recording.isRecording || recording.isPreparing) {
      void recording.stopRecording()
      return
    }
    if (recording.isProcessing) return
    void (async () => {
      if (!(await ensureReady())) return
      setPanel(null)
      await recording.startRecording()
    })()
  }, [recording, ensureReady])

  const mac = isMacPlatform(
    status?.platform ?? (typeof navigator === 'undefined' ? '' : navigator.platform),
  )
  const combo = shortcut ? effectiveDictationShortcut(status?.shortcut, mac) : null
  const comboText = combo ? serializeDictationShortcut(combo) : null

  // the latest toggle, for listeners that stay subscribed across renders
  const shortcutRef = useRef<() => void>(() => {})
  shortcutRef.current = () => {
    if (disabled || !composerOnScreen(groupRef.current)) return
    onFocusComposer?.()
    toggle()
  }

  // the shortcut pressed in a document editor beside the chat column (forwarded by main)
  useEffect(() => {
    if (!shortcut) return
    return bridge.onShortcutPressed(() => shortcutRef.current())
  }, [bridge, shortcut])

  // the shortcut pressed anywhere in this window (Home, the chat column)
  useEffect(() => {
    const combo = comboText ? parseDictationShortcut(comboText, mac) : null
    if (!combo) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return
      if (!matchDictationShortcut(combo, keyInputFromEvent(e), mac)) return
      if (!composerOnScreen(groupRef.current)) return
      e.preventDefault()
      shortcutRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [comboText, mac])

  // Settings saved another combo
  useEffect(() => {
    if (!shortcut) return
    const onChanged = () => void refresh()
    window.addEventListener(VOICE_SHORTCUT_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(VOICE_SHORTCUT_CHANGED_EVENT, onChanged)
  }, [shortcut, refresh])

  // a narrow footer gets a shorter waveform, so recording never wraps it; measured
  // before the first paint, so a narrow column never shows the full strip
  useLayoutEffect(() => {
    if (!recording.isRecording) return
    const footer = groupRef.current?.closest<HTMLElement>('.ai-input-footer')
    if (!footer) return
    // clientWidth is in the footer's own CSS px, like its container query; the
    // bounding rect would grow with the zoomed interface scale
    const measure = () => setWaveBars(waveBarsForFooter(footer.clientWidth))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(footer)
    return () => observer.disconnect()
  }, [recording.isRecording])

  const onPointerUp = () => {
    const press = pressRef.current
    pressRef.current = null
    if (press && performance.now() - press.at >= HOLD_TO_TALK_MS) void recording.stopRecording()
  }

  const micLabel = recording.isRecording ? voiceT(lang, 'micStop') : voiceT(lang, 'micStart')
  const micTip = combo
    ? `${micLabel} (${formatDictationShortcut(combo, mac)}) · ${voiceT(lang, 'micHint')}`
    : `${micLabel} · ${voiceT(lang, 'micHint')}`
  const busyLabel = recording.isProcessing ? voiceT(lang, 'transcribing') : null

  return (
    <div ref={groupRef} className={`ai-voice${recording.isRecording ? ' recording' : ''}`}>
      {recording.isRecording && (
        <LiveWaveform
          readLevel={recording.getAudioLevel}
          bars={waveBars}
          className="ai-voice-wave"
        />
      )}
      {busyLabel && (
        <span className="ai-voice-status" role="status">
          <span className="ai-voice-spinner" aria-hidden />
          {busyLabel}
        </span>
      )}
      <span className="ai-voice-live" aria-live="polite">
        {recording.isRecording ? voiceT(lang, 'listening') : ''}
      </span>
      <button
        type="button"
        className={`ai-voice-btn${recording.isRecording ? ' active' : ''}`}
        disabled={disabled || recording.isProcessing}
        aria-pressed={recording.isRecording}
        aria-label={micLabel}
        data-tip={micTip}
        onPointerDown={onPointerDown}
        onMouseDown={(e) => e.preventDefault()}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(e) => {
          // pointer presses are handled above; this is Enter/Space on a focused button
          if (e.detail !== 0) return
          toggle()
        }}
      >
        {recording.isRecording ? (
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <rect x="4" y="4" width="8" height="8" rx="1.5" fill="currentColor" />
          </svg>
        ) : (
          <IconMic />
        )}
      </button>
      <button
        type="button"
        className={`ai-voice-caret${panel ? ' open' : ''}`}
        aria-label={voiceT(lang, 'settingsTitle')}
        data-tip={voiceT(lang, 'settingsTitle')}
        aria-haspopup="dialog"
        aria-expanded={panel !== null}
        disabled={recording.isRecording}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (panel) close()
          else {
            void refresh()
            openPanel(ready ? 'settings' : 'setup')
          }
        }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path
            d="M2 6.5 5 3.5l3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {panel && (
        <div
          ref={popRef}
          className="ai-voice-pop"
          style={popStyle}
          role="dialog"
          aria-label={voiceT(lang, 'setupTitle')}
        >
          <div className="ai-voice-pop-head">
            <span className="ai-voice-pop-title">{voiceT(lang, 'setupTitle')}</span>
            <button
              type="button"
              className="voice-icon-btn"
              aria-label={voiceT(lang, 'close')}
              onClick={close}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path
                  d="M2 2l6 6M8 2 2 8"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          {panel === 'mic' ? (
            <MicPermissionWarning
              lang={lang}
              platform={status?.platform ?? ''}
              error={recording.micError}
              onOpenPrivacySettings={() => void bridge.openMicSettings()}
            />
          ) : (
            <>
              {notice && (
                <p className="ai-voice-notice">
                  {voiceT(lang, notice, { provider: apiProviderName(lang, status) })}
                </p>
              )}
              {status && (
                <VoiceEngineSwitch
                  lang={lang}
                  status={status}
                  onChange={(engine) => {
                    setNotice(null)
                    void bridge.setEngine(engine).then(setStatus)
                  }}
                />
              )}
              {status && isApi && (
                <ApiTranscriptionSettings
                  lang={lang}
                  status={status}
                  bridge={bridge}
                  onStatus={(next) => {
                    setNotice(null)
                    setStatus(next)
                  }}
                />
              )}
              {status && isOnyou && (
                <OnyouTranscriptionSettings lang={lang} status={status} onSignIn={onSignIn} />
              )}
              {isLocal && <p className="ai-voice-pop-body">{voiceT(lang, 'setupBody')}</p>}
              {isLocal && status?.serverAvailable && (
                <LocalWhisperPicker
                  lang={lang}
                  models={status.models}
                  selectedModel={status.selectedModel}
                  progress={progress}
                  recommendation={status.recommendation}
                  onModelSelect={(id) => void bridge.setModel(id).then(setStatus)}
                  onDownload={(id) => void download(id)}
                  onDelete={(id) => void bridge.deleteModel(id).then(setStatus)}
                  onCancelDownload={() => void bridge.cancelDownload()}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
