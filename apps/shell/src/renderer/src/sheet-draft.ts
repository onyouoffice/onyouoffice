import { parseSheetDraft } from '@genoffice/xlsx-gateway/domain/sheet-draft'

// Accept a complete list of amounts, never a fragment of a more complex task.
const createEnglish =
  /^(?:please\s+)?(?:create|make|build) (?:a |an |one |new )?(?:(?:monthly|weekly|annual|simple|budget|expense|expenses|sales|cost|price|list) ){0,4}(?:spreadsheet|excel sheet|xlsx)\b/i
const createKorean =
  /^(?:(?:새|간단한|월간|주간|연간|예산|지출|가계부|매출|비용|가격|목록)\s+){0,4}(?:스프레드시트|엑셀(?:\s*시트)?)(?:를|을)?\s*(?:만들어|작성해)\s*(?:줘|주세요)/
const totalEnglish = /^(?:(?:and|with)\s+)?(?:a\s+)?(?:sum|total)(?:\s+using\s+sum)?$/i
const totalKorean =
  /^(?:[을를]?\s*넣고\s*)?(?:합계|총액|총합)(?:[는를은을]\s*)?(?:SUM\s*수식으로\s*)?(?:계산해\s*(?:줘|주세요))?$/i

// Keep integer input and any requested sum within Excel's 15-digit precision.
const exactAmount = (n: number) => Number.isSafeInteger(n) && n < 1e15

interface SheetRequest {
  items: [string, number][]
  total: boolean
  headers?: [string, string]
}

// A complete Korean count list followed by a request for a new sheet.
// Require a unit on every count and consume the whole instruction.
function quantitySheet(text: string): SheetRequest | undefined {
  const match =
    /^(.+?)(?:을|를|로)?\s+(?:(품목|항목|상품명|제품명|물품명|이름)(?:과|와|,|\s*및)\s*(수량|개수)\s*(?:두|2)\s*열로\s*(?:정리한|구성한)\s+)?(?:새\s*)?(?:스프레드시트|엑셀(?:\s*시트)?)(?:를|을)?\s*(?:만들어|작성해)\s*(?:줘|주세요)[.!]?$/u.exec(
      text,
    )
  if (!match) return
  const rows = match[1]!.split(/\s*[,，]\s*/)
  if (rows.length < 2 || rows.length > 30) return
  const items: [string, number][] = []
  for (const row of rows) {
    const pair = /^([\p{L}]+(?: [\p{L}]+){0,2})\s*(\d+)\s*개$/u.exec(row)
    if (!pair || !exactAmount(Number(pair[2]))) return
    items.push([pair[1]!, Number(pair[2])])
  }
  return { items, total: false, headers: match[2] ? [match[2], match[3]!] : undefined }
}

export function sheetRequest(text: string): SheetRequest | undefined {
  if (text.length > 600) return
  const prefix = createEnglish.exec(text) ?? createKorean.exec(text)
  if (!prefix) return quantitySheet(text.trim())
  const source = text
    .slice(prefix[0].length)
    .replace(/하나의\s*시트로\s*만들어\s*(?:줘|주세요)\.?\s*$/, '')
    .replace(/^[\s.:]*(?:with\s+)?/i, '')
  const items: [string, number][] = []
  let offset = 0
  // A unit must end at a word boundary. Never consume the first syllable
  // of the next item (e.g. "우유 3000 원두 5000").
  const amounts = /([$₩]?)(\d+(?:,\d{3})*)(?:\s*(만\s*원?|천\s*원?|원)(?=$|[\s,.]|[을를]\s*넣고))?/g
  const currencies = new Set<string>()
  for (const match of source.matchAll(amounts)) {
    const [, currency, digits, unit] = match
    if (currency) currencies.add(currency)
    if (unit) currencies.add('₩')
    if (currencies.size > 1) return
    const label = source
      .slice(offset, match.index)
      .replace(/^[,\s]*(?:and\s+)?/i, '')
      .trim()
    if (!/^[\p{L}]+(?:\s+[\p{L}]+){0,3}$/u.test(label)) return
    const amount =
      Number(digits!.replaceAll(',', '')) *
      (unit?.startsWith('만') ? 10000 : unit?.startsWith('천') ? 1000 : 1)
    if (!exactAmount(amount) || items.length >= 30) return
    items.push([label, amount])
    offset = match.index + match[0].length
  }
  if (items.length < 2) return
  const suffix = source.slice(offset).trim().replace(/^,\s*/, '').replace(/\.$/, '')
  if (suffix && !totalEnglish.test(suffix) && !totalKorean.test(suffix)) return
  if (suffix && !exactAmount(items.reduce((sum, [, n]) => sum + n, 0))) return
  return { items, total: !!suffix }
}

export const SHEET_DRAFT_PROMPT = `Return only a JSON object for one new two-column spreadsheet in the user's language.
{"title":"short title without extension","headers":["Item","Amount"],"items":[["label",123]],"total":null}
Keep requested column headers verbatim. Copy each user-supplied item and amount in order. Write counts as numbers without units. Expand units into numbers (e.g. 3만 원 = 30000).
For a requested sum set total to a localized label string. The app calculates SUM. Do not include a total in items.
If the request needs anything else (formatting, other formulas, files, research, additional columns or sheets), return null.`

export function checkedSheetDraft(request: SheetRequest, raw: string) {
  const draft = parseSheetDraft(raw)
  if (
    !draft ||
    request.headers?.some((header, i) => draft.values[0]?.[i] !== header) ||
    draft.items.length !== request.items.length ||
    Boolean(draft.total) !== request.total
  )
    return
  if (
    draft.items.every(([label, n], i) => {
      const [expected, amount] = request.items[i]!
      return n === amount && label.toLowerCase() === expected.toLowerCase()
    })
  )
    return draft
}
