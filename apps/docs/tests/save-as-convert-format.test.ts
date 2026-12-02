import { describe, expect, it } from 'vitest'
import {
  originSaveAsPath,
  saveAsConvertFormat,
  saveAsExportFormat,
  saveAsFilters,
} from '../src/shared/save-as-format'

describe('Save As converted formats', () => {
  it('routes .odt to the main-process conversion, not the renderer export', () => {
    expect(saveAsConvertFormat('/a/Report.ODT')).toBe('odt')
    expect(saveAsExportFormat('/a/Report.odt')).toBeNull()
    expect(saveAsConvertFormat('/a/Report.docx')).toBeNull()
    expect(saveAsConvertFormat('/a/Report.pdf')).toBeNull()
    expect(saveAsConvertFormat('/a/Letter.rtf')).toBe('rtf')
  })

  it('lists Word first, then the converted formats, then the exports', () => {
    const names = saveAsFilters('Word Documents', null).map((f) => f.extensions[0])
    expect(names.slice(0, 3)).toEqual(['docx', 'odt', 'rtf'])
    expect(names).toContain('pdf')
  })

  it('offers the original ODF format first for a converted copy', () => {
    const filters = saveAsFilters('Word Documents', 'odt')
    expect(filters[0]!.extensions).toEqual(['odt'])
    expect(filters[1]!.extensions).toEqual(['docx'])
    expect(filters.filter((f) => f.extensions[0] === 'odt')).toHaveLength(1)
  })

  it('offers RTF first for a copy converted from .rtf', () => {
    const filters = saveAsFilters('Word Documents', 'rtf')
    expect(filters.map((f) => f.extensions[0]).slice(0, 3)).toEqual(['rtf', 'docx', 'odt'])
  })

  it('suggests the original path, with templates saved as a document beside them', () => {
    expect(originSaveAsPath('/a/Letter.odt')).toBe('/a/Letter.odt')
    expect(originSaveAsPath('/a/Letter.ott')).toBe('/a/Letter.odt')
  })
})
