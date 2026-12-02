import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DICTATION_SHORTCUT,
  comboFromInput,
  dictationShortcutProblem,
  effectiveDictationShortcut,
  formatDictationShortcut,
  isMacPlatform,
  matchDictationShortcut,
  parseDictationShortcut,
  serializeDictationShortcut,
  type DictationKeyInput,
} from '../src/voice/dictation-shortcut'
import { waveBarsForFooter } from '../src/voice/VoiceDictationButton'

function press(partial: Partial<DictationKeyInput> & { code: string }): DictationKeyInput {
  return { key: '', shift: false, control: false, alt: false, meta: false, ...partial }
}

describe('dictation shortcut parse', () => {
  it('reads the default on both platforms', () => {
    expect(parseDictationShortcut(DEFAULT_DICTATION_SHORTCUT, true)).toEqual({
      mod: true,
      ctrl: false,
      alt: false,
      shift: true,
      key: 'J',
    })
    expect(parseDictationShortcut(DEFAULT_DICTATION_SHORTCUT, false)).toEqual({
      mod: true,
      ctrl: false,
      alt: false,
      shift: true,
      key: 'J',
    })
  })

  it('treats Ctrl as ⌃ on macOS and as the main modifier elsewhere', () => {
    expect(parseDictationShortcut('Ctrl+Alt+K', true)).toMatchObject({ mod: false, ctrl: true })
    expect(parseDictationShortcut('Ctrl+Alt+K', false)).toMatchObject({ mod: true, ctrl: false })
    // Cmd only exists on macOS
    expect(parseDictationShortcut('Cmd+Shift+K', false)).toBeNull()
  })

  it('accepts letters, digits, F1-F12 and Space in any case', () => {
    expect(parseDictationShortcut('cmdorctrl+shift+j', true)?.key).toBe('J')
    expect(parseDictationShortcut('Alt+7', false)?.key).toBe('7')
    expect(parseDictationShortcut('Alt+F9', false)?.key).toBe('F9')
    expect(parseDictationShortcut('CmdOrCtrl+Shift+space', true)?.key).toBe('Space')
  })

  it('rejects unusable text', () => {
    for (const bad of [null, 42, '', 'J', 'Shift+J', 'CmdOrCtrl+', 'CmdOrCtrl+Tab', 'Hyper+J'])
      expect(parseDictationShortcut(bad, true)).toBeNull()
    // the clipboard and save shortcuts stay theirs
    expect(parseDictationShortcut('CmdOrCtrl+C', true)).toBeNull()
    expect(parseDictationShortcut('CmdOrCtrl+Shift+C', true)).not.toBeNull()
  })

  it('needs ⌘/Ctrl or Option/Alt', () => {
    const base = { mod: false, ctrl: false, alt: false, shift: true, key: 'J' }
    expect(dictationShortcutProblem(base)).toBe('modifier')
    expect(dictationShortcutProblem({ ...base, alt: true })).toBeNull()
    expect(dictationShortcutProblem({ ...base, shift: false, mod: true, key: 'V' })).toBe(
      'reserved',
    )
  })

  it('falls back to the default for a missing or broken value', () => {
    expect(serializeDictationShortcut(effectiveDictationShortcut(undefined, true))).toBe(
      DEFAULT_DICTATION_SHORTCUT,
    )
    expect(serializeDictationShortcut(effectiveDictationShortcut('Shift+J', false))).toBe(
      DEFAULT_DICTATION_SHORTCUT,
    )
  })

  it('round-trips through the stored form in a fixed order', () => {
    const combo = parseDictationShortcut('Shift+Alt+CmdOrCtrl+K', true)!
    expect(serializeDictationShortcut(combo)).toBe('CmdOrCtrl+Alt+Shift+K')
  })
})

describe('dictation shortcut format', () => {
  it('uses Apple symbols in ⌃⌥⇧⌘ order on macOS', () => {
    expect(formatDictationShortcut(effectiveDictationShortcut('', true), true)).toBe('⇧⌘J')
    expect(formatDictationShortcut(parseDictationShortcut('Ctrl+Alt+Shift+K', true)!, true)).toBe(
      '⌃⌥⇧K',
    )
  })

  it('spells the keys out elsewhere', () => {
    expect(formatDictationShortcut(effectiveDictationShortcut('', false), false)).toBe(
      'Ctrl+Shift+J',
    )
    expect(formatDictationShortcut(parseDictationShortcut('Alt+F9', false)!, false)).toBe('Alt+F9')
  })
})

describe('dictation shortcut match', () => {
  const combo = effectiveDictationShortcut('', true)

  it('matches ⇧⌘J on macOS and Ctrl+Shift+J elsewhere', () => {
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'J', code: 'KeyJ', shift: true, meta: true }),
        true,
      ),
    ).toBe(true)
    const pc = effectiveDictationShortcut('', false)
    expect(
      matchDictationShortcut(
        pc,
        press({ key: 'J', code: 'KeyJ', shift: true, control: true }),
        false,
      ),
    ).toBe(true)
    // ⌘ is not Ctrl on macOS, and the reverse
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'J', code: 'KeyJ', shift: true, control: true }),
        true,
      ),
    ).toBe(false)
    expect(
      matchDictationShortcut(pc, press({ key: 'J', code: 'KeyJ', shift: true, meta: true }), false),
    ).toBe(false)
  })

  it('needs exactly the combo', () => {
    expect(matchDictationShortcut(combo, press({ key: 'j', code: 'KeyJ', meta: true }), true)).toBe(
      false,
    )
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'J', code: 'KeyJ', shift: true, meta: true, alt: true }),
        true,
      ),
    ).toBe(false)
  })

  it('falls back to the physical key under a Korean IME or Option', () => {
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'ㅓ', code: 'KeyJ', shift: true, meta: true }),
        true,
      ),
    ).toBe(true)
    const opt = parseDictationShortcut('CmdOrCtrl+Alt+K', true)!
    expect(
      matchDictationShortcut(opt, press({ key: '˚', code: 'KeyK', alt: true, meta: true }), true),
    ).toBe(true)
  })

  it('follows the typed Latin letter on other layouts (Dvorak)', () => {
    // Dvorak types J at the KeyC position
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'J', code: 'KeyC', shift: true, meta: true }),
        true,
      ),
    ).toBe(true)
    expect(
      matchDictationShortcut(
        combo,
        press({ key: 'H', code: 'KeyJ', shift: true, meta: true }),
        true,
      ),
    ).toBe(false)
  })

  it('records a pressed combo, never with the Windows key', () => {
    expect(
      comboFromInput(press({ key: 'K', code: 'KeyK', control: true, alt: true }), false),
    ).toEqual({
      mod: true,
      ctrl: false,
      alt: true,
      shift: false,
      key: 'K',
    })
    expect(comboFromInput(press({ key: 'k', code: 'KeyK', meta: true }), false)).toBeNull()
    expect(comboFromInput(press({ key: 'Tab', code: 'Tab', meta: true }), true)).toBeNull()
  })

  it('knows macOS from Node and from the browser', () => {
    expect(isMacPlatform('darwin')).toBe(true)
    expect(isMacPlatform('MacIntel')).toBe(true)
    expect(isMacPlatform('win32')).toBe(false)
    expect(isMacPlatform('Linux x86_64')).toBe(false)
  })
})

describe('waveform bars for the composer footer', () => {
  it('shortens the waveform in a narrow footer', () => {
    expect(waveBarsForFooter(640)).toBe(24)
    expect(waveBarsForFooter(360)).toBe(12)
    expect(waveBarsForFooter(256)).toBe(8)
    // not measured yet: the full strip
    expect(waveBarsForFooter(0)).toBe(24)
  })
})
