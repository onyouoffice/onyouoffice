import { describe, expect, it } from 'vitest'
import { LANGS } from '@genoffice/i18n'
import { strings } from '../src/renderer/i18n/strings'
import { FORM_FIELD_LOST, friendlySaveError } from '../src/shared/save-errors'

const dicts = strings as Record<string, Record<string, string>>
const inLang = (lang: string) => (key: string) => dicts[lang]![key]!

describe('save errors shown to the user', () => {
  it.each(LANGS.filter((lang) => lang !== 'en'))(
    'the lost form field error is not left in English in %s',
    (lang) => {
      // as it arrives when Electron wraps a rejected handler
      const shown = friendlySaveError(`Error: ${FORM_FIELD_LOST}`, inLang(lang))
      expect(shown).toBe(dicts[lang]!.saveFormFieldLost)
      expect(shown).not.toBe(dicts.en!.saveFormFieldLost)
    },
  )

  it('keeps the page list of a failed verification and passes unknown errors through', () => {
    const t = (key: string, params?: Record<string, string>) => `${key} ${params?.pages ?? ''}`
    expect(friendlySaveError('save-verify-failed pages=1,3: gone', t)).toBe('saveVerifyFailed 1, 3')
    expect(friendlySaveError('EACCES: permission denied', t)).toBe('EACCES: permission denied')
  })
})
