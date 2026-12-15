import {
  columnLabel,
  parseRange,
  rangeAddresses,
  rangeCellCount,
} from '@genoffice/xlsx-gateway/domain/cell-address'

export type TextStyle = 'bold' | 'italic' | 'underline'

export interface StyleGrid {
  lastRow: number
  lastColumn: number
  header: (column: number) => unknown
}

export interface StyleIntent {
  range: string
  addresses: string[]
  column?: number
  required?: TextStyle
}

export const STYLE_PROMPT = `You classify spreadsheet commands. Reply with exactly one uppercase word: BOLD, ITALIC, UNDERLINE, ASK, or AGENT. The only editable target is preselected. If the target is missing, unclear or the request is negated, output ASK. For analysis, writing data, or other tasks output AGENT. For affirmative formatting requests output one matching command. Emphasis or stand out means BOLD. Never explain.
강조하지 마 = ASK
비교해 줘 = AGENT
기울여 줘 = ITALIC
밑줄을 그어 줘 = UNDERLINE
눈에 띄게 해줘 = BOLD`

// Only positive, single-target formatting can bypass the general agent.
// Only the user's own words and one locally resolved address leave the app.
const cue =
  /눈에\s*띄|강조|두드러|돋보|굵|진하게|기울|이탤릭|밑줄|볼드|stand out|emphasi[sz]|bold|italic|underline|easier to spot|more prominent|draw attention/i
const complexTask =
  /해제|취소|없애|\b(?:remove|undo)\b|삭제|분석|비교|입력|저장|계산|정렬|요약|제목|포함|제외|조건|색상|빨간|배경|하고\s|그리고|(?:\band\b|\bor\b|\bexcept\b|\bsave\b|\bdelete\b|\bcompare\b|\banaly[sz]e\b|\bsort\b|\bcolor\b|\bheader\b)/i

export function mightStyle(text: string): boolean {
  return text.length <= 120 && cue.test(text) && !/[\r\n]/.test(text)
}

const negative =
  /하지|말아|말고|말자|빼고|지\s*마|안\s|않|아니|금지|\b(?:not|never|without|avoid|stop|don't|dont|no)\b/i
const pronoun = /^(?:이|그|저|여기|거기|위|아래|선택|this|that|it|these|those|selected|all)$/i

// null leaves the existing agent in charge. "ask" means no model call and
// no write: the requested target is missing, ambiguous or expressly negated.
export function resolveStyleIntent(text: string, grid: StyleGrid): StyleIntent | 'ask' | null {
  if (!mightStyle(text)) return null
  const input = text.trim().replace(/[.!]$/, '').trim()
  if (complexTask.test(input)) return null
  if (negative.test(input)) return 'ask'
  if (!/^[a-zA-Z0-9가-힣 :]+$/.test(input)) return null
  const ko =
    /^([A-Za-z]{1,3}[1-9]\d{0,6}(?::[A-Za-z]{1,3}[1-9]\d{0,6})?|[가-힣A-Za-z]{1,30}?)(?:\s*(?:부분|열|컬럼)(?:의?\s*값들?)?)?(?:만|에|을|를|은|는)?\s+(.+?(?:줘|주세요|해|해라|표시))$/.exec(
      input,
    )
  const en =
    /^(?:please )?(?:make |emphasi[sz]e |underline |italicize |draw attention to )(?:the )?(?:values under )?([a-z]{1,30}|[a-z]{1,3}[1-9]\d{0,6}(?::[a-z]{1,3}[1-9]\d{0,6})?)(?: column)?(?: (?:stand out|bold|italic|underlined|easier to spot|more prominent))?$/i.exec(
      input,
    )
  const name = (ko ?? en)?.[1]
  if (!name) return null
  if (pronoun.test(name)) return 'ask'
  const body = ko ? ko[2]! : input
  // A qualifier or a second target must never widen the first match.
  if (
    ko &&
    !/^(?:(?:좀|조금|더|잘|확|한눈에)\s*)*(?:눈에\s*띄|강조|두드러|돋보|굵|진하게|기울|이탤릭|밑줄|볼드)/.test(
      body,
    )
  )
    return null
  if (ko && /만|행|셀|열|부분|중에|보다|경우|부터|까지|빼|값|대신|색|[0-9:]/.test(body)) return null
  if (!cue.test(body)) return null
  const hints: TextStyle[] = []
  if (/굵|볼드|bold/i.test(body)) hints.push('bold')
  if (/기울|이탤릭|italic/i.test(body)) hints.push('italic')
  if (/밑줄|underline/i.test(body)) hints.push('underline')
  if (hints.length > 1) return null
  const hint = hints[0] ? { required: hints[0] } : {}
  if (/\d/.test(name)) {
    if (/열|컬럼|column|values under/i.test(input)) return 'ask'
    const range = name.toUpperCase()
    const bounds = parseRange(range)
    if (bounds.endRow > 1048575 || bounds.endColumn > 16383 || rangeCellCount(bounds) > 32)
      return 'ask'
    const addresses = rangeAddresses(bounds)
    if (addresses[0] !== range.split(':')[0]) return 'ask'
    return { range, addresses, ...hint }
  }
  const { lastRow, lastColumn } = grid
  if (lastColumn < 0 || lastColumn >= 64 || lastRow < 1 || lastRow > 32) return 'ask'
  const matches: number[] = []
  for (let c = 0; c <= lastColumn; c++) {
    const value = grid.header(c)
    if (typeof value !== 'string') return 'ask'
    const header = value.trim().toLowerCase()
    if (header === name.toLowerCase()) matches.push(c)
    // The last syllable of a header may itself look like a Korean particle.
    else if (ko && header.startsWith(name.toLowerCase()) && input.toLowerCase().startsWith(header))
      return 'ask'
  }
  if (matches.length !== 1) return 'ask'
  const column = matches[0]!
  const label = columnLabel(column)
  const range = label + '2:' + label + (lastRow + 1)
  return { range, addresses: rangeAddresses(parseRange(range)), column, ...hint }
}

export function interpretStyle(intent: StyleIntent, reply: string): TextStyle | null {
  const value = reply.trim().toLowerCase()
  if (value !== 'bold' && value !== 'italic' && value !== 'underline') return null
  return intent.required && intent.required !== value ? null : value
}
