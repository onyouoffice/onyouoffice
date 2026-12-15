import { describe, expect, it } from 'vitest'
import { workbookOperationSchema } from '@genoffice/xlsx-gateway/domain/workbook-dsl'
import { GUIDE_NAMES } from '../src/renderer/ai/guides'
import {
  OPERATION_FIELD_HINTS,
  OPERATION_GUIDE_GROUPS,
  operationFieldList,
  operationFields,
  operationSignature,
} from '../src/renderer/ai/operation-fields'
import { WORKBOOK_TOOLS } from '../src/renderer/ai/tools'

const proposeDescription = () => {
  const tool = WORKBOOK_TOOLS.find((t) => t.name === 'propose_operations')
  expect(tool).toBeDefined()
  return tool!.description
}

const signatureOf = (op: string) => {
  const entry = operationFields().find((e) => e.op === op)
  expect(entry, op).toBeDefined()
  return operationSignature(entry!)
}

/** every op of the schema with its own field names, straight from zod */
const schemaOps = workbookOperationSchema.options.map((option) => ({
  op: (option.shape.op as { value: string }).value,
  fields: Object.keys(option.shape).filter((key) => key !== 'op'),
}))

describe('propose_operations field names for the in-app Sheets AI', () => {
  it('lists every operation of the schema with every one of its fields', () => {
    const description = proposeDescription()
    for (const { op, fields } of schemaOps) {
      const match = new RegExp(`(^|[\\s:])${op}\\{([^}]*)\\}`).exec(description)
      expect(match, op).not.toBeNull()
      const listed = match![2]!.split(',').map((f) => f.split(':')[0]!.replace(/\?$/, ''))
      expect(listed, op).toEqual(fields)
    }
  })

  it('gives set_col_width its real fields, not guessed ones', () => {
    expect(signatureOf('set_col_width')).toBe('set_col_width{sheetId,column,count?,widthPx}')
    const description = proposeDescription()
    expect(description).toContain('set_col_width{sheetId,column,count?,widthPx}')
    expect(description).not.toMatch(/set_col_width\{[^}]*\b(startCol|endCol|width)\b/)
    expect(signatureOf('set_row_height')).toBe('set_row_height{sheetId,row,count?,heightPoints}')
  })

  it('marks optional fields and spells out short literal choices', () => {
    expect(signatureOf('set_cell')).toBe('set_cell{sheetId,address,value,expectedValue?}')
    expect(signatureOf('sort_range')).toMatch(/order:asc\|desc/)
    expect(signatureOf('add_sheet')).toBe('add_sheet{name,rows?,columns?}')
  })

  it('notes the rules between fields a signature cannot show', () => {
    expect(signatureOf('set_range')).toBe('set_range{sheetId,start?,range?,values}(start or range)')
    expect(signatureOf('copy_range')).toMatch(/\(filterColumn\+filterValues together\)$/)
    expect(signatureOf('set_page_setup')).toMatch(/\(scale or fitToWidth\/fitToHeight, not both\)$/)
    const description = proposeDescription()
    for (const hint of Object.values(OPERATION_FIELD_HINTS)) expect(description).toContain(hint)
    // every hinted op and every field it names is real
    for (const [op, hint] of Object.entries(OPERATION_FIELD_HINTS)) {
      const fields = schemaOps.find((e) => e.op === op)?.fields
      expect(fields, op).toBeDefined()
      for (const name of hint
        .match(/[a-z][A-Za-z]+/g)!
        .filter((w) => /[A-Z]/.test(w) || fields!.includes(w))) {
        expect(fields, `${op}: ${name}`).toContain(name)
      }
    }
  })

  it('names every op in exactly one guide group, each a real guide', () => {
    const grouped = Object.values(OPERATION_GUIDE_GROUPS).flat()
    expect(new Set(grouped).size).toBe(grouped.length)
    expect([...grouped].sort()).toEqual(schemaOps.map((e) => e.op).sort())
    for (const group of Object.keys(OPERATION_GUIDE_GROUPS)) {
      if (group !== 'basic') expect(GUIDE_NAMES, group).toContain(group)
    }
    expect(operationFieldList()).not.toContain('other:')
  })

  it('advertises the accepted format keys', () => {
    expect(signatureOf('format_range')).toMatch(/format keys: .*italic.*textRotation/)
    expect(signatureOf('format_range')).not.toContain('skew')
  })

  it('stays compact', () => {
    // about 2,700 characters for 56 ops today; the bound catches a schema dump
    expect(operationFieldList().length).toBeLessThan(3_500)
    expect(proposeDescription().length).toBeLessThan(5_000)
  })
})
