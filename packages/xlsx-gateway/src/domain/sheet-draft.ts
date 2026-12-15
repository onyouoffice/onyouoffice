import { z } from 'zod'

// A draft can describe one small two-column grid. The host owns all formulas,
// coordinates and sheet identifiers. No model-authored commands cross the bridge.
const label = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^=+@-][^\r\n]*$/)
const draftSchema = z.strictObject({
  title: label.max(48).regex(/^[\p{L}\p{N} _-]+$/u),
  headers: z.tuple([label, label]),
  items: z
    .array(z.tuple([label, z.number().finite()]))
    .min(1)
    .max(30),
  total: label.nullable(),
})

export function parseSheetDraft(raw: string) {
  if (raw.length > 6000) return
  try {
    const result = draftSchema.safeParse(JSON.parse(raw))
    if (!result.success) return
    const { title, headers, items, total } = result.data
    const values: (string | number)[][] = [headers, ...items]
    if (total) values.push([total, `=SUM(B2:B${values.length})`])
    return { title, items, total, values }
  } catch {
    return
  }
}
