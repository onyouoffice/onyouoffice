/**
 * The keyboard shortcut that starts and stops dictation in the chat composer.
 *
 * Node-free and DOM-free: the shell main process matches it against Electron's
 * before-input-event input (a key pressed while a document editor has focus), the shell
 * renderer against keydown events, and the Settings recorder turns a pressed combo into
 * the stored text.
 *
 * Stored as an Electron-style accelerator: `CmdOrCtrl+Shift+J`. `CmdOrCtrl` is ⌘ on macOS
 * and Ctrl elsewhere; `Ctrl` is the separate ⌃ key and only exists on macOS. A combo needs
 * ⌘/Ctrl or Option/Alt: Shift alone would swallow a capital letter.
 *
 * The default avoids ⇧⌘D, which Docs (double underline) and Markdown (duplicate block)
 * already use, and Slides' ⌘D duplicate, which ignores Shift.
 */

export const DEFAULT_DICTATION_SHORTCUT = 'CmdOrCtrl+Shift+J'

export interface DictationCombo {
  /** ⌘ on macOS, Ctrl elsewhere */
  readonly mod: boolean
  /** the ⌃ key on macOS; always false elsewhere (Ctrl is `mod` there) */
  readonly ctrl: boolean
  readonly alt: boolean
  readonly shift: boolean
  /** A-Z, 0-9, F1-F12 or Space */
  readonly key: string
}

/** The parts of a key press both Electron's Input and a DOM KeyboardEvent can give. */
export interface DictationKeyInput {
  /** the character the layout typed (`key` on both) */
  readonly key: string
  /** the physical key (`code` on both) */
  readonly code: string
  readonly shift: boolean
  readonly control: boolean
  readonly alt: boolean
  readonly meta: boolean
}

/** a DOM keyboard event in the shape matchDictationShortcut takes */
export function keyInputFromEvent(event: {
  readonly key: string
  readonly code: string
  readonly shiftKey: boolean
  readonly ctrlKey: boolean
  readonly altKey: boolean
  readonly metaKey: boolean
}): DictationKeyInput {
  return {
    key: event.key,
    code: event.code,
    shift: event.shiftKey,
    control: event.ctrlKey,
    alt: event.altKey,
    meta: event.metaKey,
  }
}

const KEY_RE = /^(?:[A-Z0-9]|F(?:[1-9]|1[0-2])|Space)$/

function keyToken(raw: string): string | null {
  const upper = raw.length === 1 ? raw.toUpperCase() : raw
  const token = upper.toLowerCase() === 'space' ? 'Space' : upper
  return KEY_RE.test(token) ? token : null
}

/**
 * The key a press names: a Latin letter or digit the layout typed wins (on Dvorak the key
 * that types J is not at KeyJ), otherwise the physical key, since Option on macOS and an
 * IME (Korean, Japanese) type other characters at the same position.
 */
export function keyFromInput(input: Pick<DictationKeyInput, 'key' | 'code'>): string | null {
  if (/^[a-z0-9]$/i.test(input.key)) return input.key.toUpperCase()
  const letter = /^Key([A-Z])$/.exec(input.code)
  if (letter) return letter[1]!
  const digit = /^Digit([0-9])$/.exec(input.code)
  if (digit) return digit[1]!
  if (input.code === 'Space' || input.key === ' ') return 'Space'
  if (/^F(?:[1-9]|1[0-2])$/.test(input.code)) return input.code
  return null
}

/** a stored accelerator as a combo, or null when it is not a usable dictation shortcut */
export function parseDictationShortcut(text: unknown, mac: boolean): DictationCombo | null {
  if (typeof text !== 'string') return null
  const parts = text
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 2) return null
  const key = keyToken(parts[parts.length - 1]!)
  if (!key) return null
  let mod = false
  let ctrl = false
  let alt = false
  let shift = false
  for (const part of parts.slice(0, -1)) {
    switch (part.toLowerCase()) {
      case 'cmdorctrl':
      case 'commandorcontrol':
        mod = true
        break
      case 'cmd':
      case 'command':
        if (!mac) return null
        mod = true
        break
      case 'ctrl':
      case 'control':
        if (mac) ctrl = true
        else mod = true
        break
      case 'alt':
      case 'option':
        alt = true
        break
      case 'shift':
        shift = true
        break
      default:
        return null
    }
  }
  const combo = { mod, ctrl, alt, shift, key }
  return dictationShortcutProblem(combo) ? null : combo
}

/**
 * Combos the dictation shortcut may not take: no ⌘/Ctrl/Option/Alt, or ⌘/Ctrl with one
 * letter the whole app relies on (copy, paste, undo, save, quit…).
 */
export function dictationShortcutProblem(combo: DictationCombo): 'modifier' | 'reserved' | null {
  if (!combo.mod && !combo.ctrl && !combo.alt) return 'modifier'
  if (combo.mod && !combo.ctrl && !combo.alt && !combo.shift && RESERVED_MOD_KEYS.has(combo.key))
    return 'reserved'
  return null
}

const RESERVED_MOD_KEYS = new Set(['A', 'C', 'F', 'N', 'O', 'P', 'Q', 'S', 'V', 'W', 'X', 'Z'])

/** the combo as stored text (`CmdOrCtrl+Shift+J`), modifiers in a fixed order */
export function serializeDictationShortcut(combo: DictationCombo): string {
  const parts: string[] = []
  if (combo.mod) parts.push('CmdOrCtrl')
  if (combo.ctrl) parts.push('Ctrl')
  if (combo.alt) parts.push('Alt')
  if (combo.shift) parts.push('Shift')
  parts.push(combo.key)
  return parts.join('+')
}

/** the stored shortcut, or the default when it is missing or unusable */
export function effectiveDictationShortcut(text: unknown, mac: boolean): DictationCombo {
  return (
    parseDictationShortcut(text, mac) ?? parseDictationShortcut(DEFAULT_DICTATION_SHORTCUT, mac)!
  )
}

/** how a menu shows it: `⇧⌘J` on macOS (Apple's ⌃⌥⇧⌘ order), `Ctrl+Shift+J` elsewhere */
export function formatDictationShortcut(combo: DictationCombo, mac: boolean): string {
  if (mac) {
    return `${combo.ctrl ? '⌃' : ''}${combo.alt ? '⌥' : ''}${combo.shift ? '⇧' : ''}${
      combo.mod ? '⌘' : ''
    }${combo.key}`
  }
  const parts: string[] = []
  if (combo.mod) parts.push('Ctrl')
  if (combo.alt) parts.push('Alt')
  if (combo.shift) parts.push('Shift')
  parts.push(combo.key)
  return parts.join('+')
}

/**
 * The combo a press makes, for the Settings recorder: null while only modifiers are held
 * or for a key the shortcut cannot use. The Windows key is not a dictation modifier.
 */
export function comboFromInput(input: DictationKeyInput, mac: boolean): DictationCombo | null {
  if (!mac && input.meta) return null
  const key = keyFromInput(input)
  if (!key) return null
  return {
    mod: mac ? input.meta : input.control,
    ctrl: mac ? input.control : false,
    alt: input.alt,
    shift: input.shift,
    key,
  }
}

/** the press is exactly this combo (no extra modifiers) */
export function matchDictationShortcut(
  combo: DictationCombo,
  input: DictationKeyInput,
  mac: boolean,
): boolean {
  const pressed = comboFromInput(input, mac)
  return (
    pressed !== null &&
    pressed.key === combo.key &&
    pressed.mod === combo.mod &&
    pressed.ctrl === combo.ctrl &&
    pressed.alt === combo.alt &&
    pressed.shift === combo.shift
  )
}

/** true on macOS, from Node's process.platform or a renderer's navigator */
export function isMacPlatform(platform: string): boolean {
  return platform === 'darwin' || /^mac/i.test(platform)
}
