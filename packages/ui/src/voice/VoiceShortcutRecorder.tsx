import { useCallback, useEffect, useState, type KeyboardEvent } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  comboFromInput,
  dictationShortcutProblem,
  effectiveDictationShortcut,
  formatDictationShortcut,
  isMacPlatform,
  keyInputFromEvent,
  serializeDictationShortcut,
} from './dictation-shortcut'
import { voiceT, type VoiceStringKey } from './strings-voice'
import { VOICE_SHORTCUT_CHANGED_EVENT } from './VoiceDictationButton'
import type { VoiceBridge, VoiceStatus } from './voice-bridge'

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn'])

/**
 * Settings' dictation shortcut control: the current combo on a button; clicking it
 * records the next combo pressed (Escape cancels), and Reset to default goes back to
 * the built-in one. The combo must hold ⌘/Ctrl or Option/Alt (dictation-shortcut.ts).
 */
export function VoiceShortcutRecorder({
  lang,
  bridge,
}: {
  readonly lang: Lang
  readonly bridge: VoiceBridge
}) {
  const [status, setStatus] = useState<VoiceStatus | null>(null)
  const [listening, setListening] = useState(false)
  const [problem, setProblem] = useState<VoiceStringKey | null>(null)

  useEffect(() => {
    let live = true
    bridge
      .status()
      .then((next) => {
        if (live) setStatus(next)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [bridge])

  const mac = isMacPlatform(
    status?.platform ?? (typeof navigator === 'undefined' ? '' : navigator.platform),
  )
  const current = formatDictationShortcut(effectiveDictationShortcut(status?.shortcut, mac), mac)
  const isDefault = !status?.shortcut

  const save = useCallback(
    async (text: string) => {
      try {
        setStatus(await bridge.setShortcut(text))
        window.dispatchEvent(new Event(VOICE_SHORTCUT_CHANGED_EVENT))
      } catch {
        // the old combo stays
      }
    },
    [bridge],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!listening) return
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey
    // Tab still moves focus (and ends recording on blur)
    if (e.key === 'Tab' && plain) return
    e.preventDefault()
    // the composer must not start dictation from the combo being recorded
    e.stopPropagation()
    if (e.key === 'Escape' && plain) {
      setListening(false)
      setProblem(null)
      return
    }
    if (MODIFIER_KEYS.has(e.key)) return
    const pressed = comboFromInput(keyInputFromEvent(e.nativeEvent), mac)
    if (!pressed) {
      setProblem('shortcutUnsupportedKey')
      return
    }
    const why = dictationShortcutProblem(pressed)
    if (why) {
      setProblem(
        why === 'reserved'
          ? 'shortcutReserved'
          : mac
            ? 'shortcutNeedsModifierMac'
            : 'shortcutNeedsModifier',
      )
      return
    }
    setProblem(null)
    setListening(false)
    void save(serializeDictationShortcut(pressed))
  }

  return (
    <div className="voice-shortcut">
      <div className="voice-shortcut-controls">
        <button
          type="button"
          className={`voice-shortcut-key${listening ? ' listening' : ''}`}
          aria-label={`${voiceT(lang, 'shortcutChange')}: ${current}`}
          aria-pressed={listening}
          onClick={() => {
            setProblem(null)
            setListening((on) => !on)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setListening(false)}
        >
          {listening ? voiceT(lang, 'shortcutPress') : <kbd>{current}</kbd>}
        </button>
        <button
          type="button"
          className="voice-shortcut-reset"
          disabled={isDefault}
          onClick={() => {
            setProblem(null)
            setListening(false)
            void save('')
          }}
        >
          {voiceT(lang, 'shortcutReset')}
        </button>
      </div>
      {problem && (
        <p className="voice-shortcut-problem" role="alert">
          {voiceT(lang, problem)}
        </p>
      )}
    </div>
  )
}
