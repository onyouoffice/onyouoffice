import { z } from 'zod'
import {
  formatPropertyNames,
  workbookOperationSchema,
} from '@genoffice/xlsx-gateway/domain/workbook-dsl'

/**
 * The field names of every workbook operation, for propose_operations'
 * description: one compact signature per op, `set_col_width{sheetId,column,
 * count?,widthPx}`, built from the same zod schema the batch is validated
 * with, so the names a model reads are the names it is checked against.
 *
 * Without them a model that skipped load_guide guessed the fields from the op
 * name (`startCol`/`endCol`/`width` for set_col_width) and lost a round to the
 * rejection. Only names, `?` for optional and short literal choices are
 * listed; nested objects (format, rule, validation, chart and pivot options)
 * keep their definitions in the guides.
 */

/** Ops in the order the description lists them, under the guide that documents their fields. */
export const OPERATION_GUIDE_GROUPS: Readonly<Record<string, readonly string[]>> = {
  basic: ['set_cell', 'set_formula', 'clear_cell', 'rename_sheet'],
  writing: [
    'set_range',
    'fill_range',
    'copy_range',
    'move_range',
    'convert_to_values',
    'clear_range',
    'find_replace',
  ],
  formatting: ['format_range'],
  layout: [
    'sort_range',
    'merge_cells',
    'unmerge_cells',
    'set_row_height',
    'set_col_width',
    'set_rows_hidden',
    'set_cols_hidden',
    'set_freeze',
    'set_page_setup',
  ],
  structure: [
    'insert_rows',
    'delete_rows',
    'insert_cols',
    'delete_cols',
    'add_sheet',
    'delete_sheet',
    'duplicate_sheet',
    'set_sheet_hidden',
    'move_sheet',
    'protect_sheet',
  ],
  charts: [
    'add_chart',
    'edit_chart',
    'delete_visual',
    'add_sparkline',
    'add_shape',
    'edit_shape',
    'add_image',
  ],
  pivot: ['add_pivot', 'refresh_pivot'],
  table: [
    'add_table',
    'add_table_row',
    'add_table_column',
    'delete_table_row',
    'delete_table_column',
    'delete_table',
  ],
  data: [
    'set_hyperlink',
    'set_filter',
    'clear_filter',
    'set_filter_criteria',
    'add_conditional_format',
    'clear_conditional_formats',
    'set_data_validation',
    'set_note',
    'add_defined_name',
    'delete_defined_name',
  ],
}

/**
 * Rules between fields that the field list alone cannot show (the schema
 * checks them when the batch is expanded), as a terse note after the op's
 * signature. Kept to the ones models get wrong.
 */
export const OPERATION_FIELD_HINTS: Readonly<Record<string, string>> = {
  set_range: 'start or range',
  copy_range: 'filterColumn+filterValues together',
  set_page_setup: 'scale or fitToWidth/fitToHeight, not both',
}

/** A literal choice is spelled out (`order:asc|desc`) only while it stays this short. */
const MAX_CHOICES = 4
const MAX_CHOICE_CHARS = 12

interface JsonSchema {
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  properties?: Record<string, JsonSchema>
  required?: string[]
}

export interface OperationFields {
  op: string
  fields: { name: string; optional: boolean; choices?: readonly string[] }[]
}

/** Short string literals a field takes, when it takes nothing else. */
function choicesOf(schema: JsonSchema): string[] | undefined {
  const variants = schema.anyOf ?? schema.oneOf
  const values = variants
    ? variants.flatMap((v) => (v.type === 'null' ? [] : (choicesOf(v) ?? [null])))
    : (schema.enum ?? (schema.const !== undefined ? [schema.const] : undefined))
  if (!values || values.length === 0 || values.length > MAX_CHOICES) return undefined
  if (!values.every((v) => typeof v === 'string' && v.length > 0 && v.length <= MAX_CHOICE_CHARS))
    return undefined
  return values as string[]
}

let cached: OperationFields[] | undefined

/** Every operation's fields, in the zod schema's order. */
export function operationFields(): OperationFields[] {
  if (cached) return cached
  // io: 'input' — a field with a default is optional to the caller
  const json = z.toJSONSchema(workbookOperationSchema, {
    io: 'input',
    unrepresentable: 'any',
  }) as JsonSchema
  cached = (json.oneOf ?? json.anyOf ?? []).flatMap((variant): OperationFields[] => {
    const op = variant.properties?.op?.const
    if (typeof op !== 'string') return []
    const required = new Set(variant.required ?? [])
    const fields = Object.entries(variant.properties ?? {})
      .filter(([name]) => name !== 'op')
      .map(([name, schema]) => {
        const choices = choicesOf(schema)
        return { name, optional: !required.has(name), ...(choices ? { choices } : {}) }
      })
    return [{ op, fields }]
  })
  return cached
}

/** `set_col_width{sheetId,column,count?,widthPx}`, plus `(…)` for a rule between fields */
export function operationSignature(entry: OperationFields): string {
  const fields = entry.fields.map(
    (f) => `${f.name}${f.optional ? '?' : ''}${f.choices ? `:${f.choices.join('|')}` : ''}`,
  )
  const hint =
    entry.op === 'format_range'
      ? `format keys: ${formatPropertyNames.join(',')}. Report unsupported properties`
      : OPERATION_FIELD_HINTS[entry.op]
  return `${entry.op}{${fields.join(',')}}${hint ? `(${hint})` : ''}`
}

/**
 * The operation list of propose_operations' description, grouped by the guide
 * that has the nested field definitions: `basic: set_cell{…} …; writing(guide
 * writing): set_range{…} …`. An op the groups do not name is listed last, so a
 * new operation is never left out of what the model reads.
 */
export function operationFieldList(): string {
  const byOp = new Map(operationFields().map((entry) => [entry.op, entry]))
  const listed = new Set<string>()
  const parts: string[] = []
  for (const [group, ops] of Object.entries(OPERATION_GUIDE_GROUPS)) {
    const signatures = ops.flatMap((op) => {
      const entry = byOp.get(op)
      if (!entry) return []
      listed.add(op)
      return [operationSignature(entry)]
    })
    if (signatures.length > 0) parts.push(`${group}: ${signatures.join(' ')}`)
  }
  const rest = [...byOp.values()].filter((entry) => !listed.has(entry.op))
  if (rest.length > 0) parts.push(`other: ${rest.map(operationSignature).join(' ')}`)
  return parts.join('; ')
}
