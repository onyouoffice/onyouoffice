import { describe, expect, it } from 'vitest'
import { LANGS } from '@genoffice/i18n'
import { normalizeAiPanelPrefs, sameAiPanelPrefs } from '../src/ai-panel-prefs'
import { COMPANION_ART } from '../src/companion-art'
import {
  COMPANION_IDS,
  COMPANION_NAME_MAX,
  DEFAULT_COMPANION_PREFS,
  cleanCompanionName,
  companionDisplayName,
  normalizeCompanionPrefs,
} from '../src/companion-prefs'
import { companionStateFor } from '../src/companion-state'
import { COMPANION_LABELS, companionText } from '../src/strings-companion'

describe('companion prefs', () => {
  it('defaults to Paige, animated, no custom name', () => {
    expect(normalizeCompanionPrefs(undefined)).toEqual(DEFAULT_COMPANION_PREFS)
    expect(DEFAULT_COMPANION_PREFS).toEqual({ id: 'paige', name: '', motion: 'animated' })
  })

  it('drops unknown characters and motion modes', () => {
    expect(normalizeCompanionPrefs({ id: 'nobody', motion: 'wild' })).toEqual(
      DEFAULT_COMPANION_PREFS,
    )
    expect(normalizeCompanionPrefs({ id: 'plume', motion: 'hidden', name: 'Quill' })).toEqual({
      id: 'plume',
      name: 'Quill',
      motion: 'hidden',
    })
  })

  it('trims, flattens and caps custom names', () => {
    expect(cleanCompanionName('  Ada \n Lovelace ')).toBe('Ada Lovelace')
    expect(cleanCompanionName(42)).toBe('')
    expect(Array.from(cleanCompanionName('x'.repeat(80)))).toHaveLength(COMPANION_NAME_MAX)
    // surrogate pairs are never cut in half
    expect(cleanCompanionName('😀'.repeat(30))).toBe('😀'.repeat(COMPANION_NAME_MAX))
  })

  it('shows the character name when no custom name is set', () => {
    expect(companionDisplayName({ id: 'blink', name: '', motion: 'still' })).toBe('Blink')
    expect(companionDisplayName({ id: 'blink', name: 'Dot', motion: 'still' })).toBe('Dot')
  })

  it('rides along with the AI panel preferences', () => {
    const prefs = normalizeAiPanelPrefs({ companion: { id: 'blink' } })
    expect(prefs.companion).toEqual({ id: 'blink', name: '', motion: 'animated' })
    expect(normalizeAiPanelPrefs({}).companion).toEqual(DEFAULT_COMPANION_PREFS)
    const renamed = normalizeAiPanelPrefs({ companion: { id: 'blink', name: 'Dot' } })
    expect(sameAiPanelPrefs(prefs, renamed)).toBe(false)
    expect(sameAiPanelPrefs(prefs, normalizeAiPanelPrefs({ companion: { id: 'blink' } }))).toBe(
      true,
    )
  })
})

describe('companion state mapping', () => {
  const run = { busy: false, hasOutput: false, failed: false }

  it('thinks before the first output and works once text or steps arrive', () => {
    expect(companionStateFor({ ...run, busy: true }, false)).toBe('thinking')
    expect(companionStateFor({ ...run, busy: true, hasOutput: true }, false)).toBe('working')
  })

  it('a new run wins over an old error', () => {
    expect(companionStateFor({ busy: true, hasOutput: false, failed: true }, true)).toBe('thinking')
  })

  it('a confirm card waiting on the user wins, even mid-run', () => {
    expect(
      companionStateFor(
        { busy: true, hasOutput: true, failed: false, awaitingApproval: true },
        false,
      ),
    ).toBe('approval')
  })

  it('an error is never shown as done', () => {
    expect(companionStateFor({ ...run, failed: true }, true)).toBe('error')
  })

  it('a pending confirmation beats the done pose', () => {
    expect(companionStateFor({ ...run, awaitingApproval: true }, true)).toBe('approval')
  })

  it('done only right after a finished run, otherwise idle', () => {
    expect(companionStateFor(run, true)).toBe('done')
    expect(companionStateFor(run, false)).toBe('idle')
  })
})

describe('companion strings', () => {
  it('covers every language with every key and the name placeholder', () => {
    const keys = Object.keys(COMPANION_LABELS.en).sort()
    for (const lang of LANGS) {
      const labels = COMPANION_LABELS[lang]
      expect(labels, lang).toBeDefined()
      expect(Object.keys(labels).sort(), lang).toEqual(keys)
      expect(labels.greeting, lang).toContain('{name}')
      for (const id of COMPANION_IDS) expect(labels.persona[id], `${lang} ${id}`).toBeTruthy()
      for (const value of Object.values(labels)) {
        if (typeof value === 'string') expect(value.trim(), lang).not.toBe('')
      }
    }
    expect(companionText(COMPANION_LABELS.en.greeting, 'Paige')).toBe("Hi, I'm Paige.")
  })
})

describe('companion art', () => {
  it('every reference resolves to a def of the same rig, all ids carry the instance token', () => {
    for (const id of COMPANION_IDS) {
      const { defs, rig } = COMPANION_ART[id]
      const defined = new Set([...defs.matchAll(/id="([^"]+)"/g)].map((m) => m[1]))
      const used = [...`${defs}${rig}`.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])
      expect(used.length, id).toBeGreaterThan(0)
      for (const ref of used) expect(defined.has(ref), `${id} ${ref}`).toBe(true)
      for (const def of defined) expect(def.endsWith('__ID__'), `${id} ${def}`).toBe(true)
      // inline style attributes would be blocked by the strict CSP
      expect(rig, id).not.toMatch(/\sstyle=/)
    }
  })
})
