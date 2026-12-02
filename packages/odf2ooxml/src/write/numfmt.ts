/**
 * SpreadsheetML number formats → ODF data styles for the .xlsx → .ods export.
 *
 * A format code is classified into the ODF value type a cell must carry
 * (`float`, `percentage`, `currency`, `date`, `time`, `string`) and the
 * `number:*-style` element that renders it. Only the first section of a
 * code is mapped (the positive / general case); extra sections (negative
 * colors, zero text) are reported so the caller can count them. Codes with
 * no provable mapping (fractions, scaling commas, conditions) classify as
 * `general` and render with the default number display.
 */

import { escText } from './package'

export type ValueKind = 'general' | 'float' | 'percentage' | 'currency' | 'date' | 'time' | 'text'

export interface NumberFormat {
  kind: ValueKind
  /** the data-style element, `{{name}}` standing for its style:name; null for general/text */
  styleXml: string | null
  /** whether the code had sections or tokens beyond what was mapped */
  lossy: boolean
  /** decimals / grouping for float-like kinds (display text) */
  decimals: number
  grouping: boolean
  currencySymbol?: string
  /** ISO 4217 code when the symbol is unambiguous */
  currencyCode?: string
  /** date/time tokens, for the display text */
  dateTokens?: DateToken[]
}

/** ECMA-376 §18.8.30 built-in formats (the ones without locale variation) */
export const BUILTIN_FORMATS: Record<number, string> = {
  0: 'General',
  1: '0',
  2: '0.00',
  3: '#,##0',
  4: '#,##0.00',
  9: '0%',
  10: '0.00%',
  11: '0.00E+00',
  12: '# ?/?',
  13: '# ??/??',
  14: 'm/d/yyyy',
  15: 'd-mmm-yy',
  16: 'd-mmm',
  17: 'mmm-yy',
  18: 'h:mm AM/PM',
  19: 'h:mm:ss AM/PM',
  20: 'h:mm',
  21: 'h:mm:ss',
  22: 'm/d/yyyy h:mm',
  37: '#,##0 ;(#,##0)',
  38: '#,##0 ;[Red](#,##0)',
  39: '#,##0.00;(#,##0.00)',
  40: '#,##0.00;[Red](#,##0.00)',
  45: 'mm:ss',
  46: '[h]:mm:ss',
  47: 'mmss.0',
  48: '##0.0E+0',
  49: '@',
}

const CURRENCY_CODES: Record<string, string> = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  '₩': 'KRW',
  '₹': 'INR',
}

export type DateToken =
  | { t: 'year'; long: boolean }
  | { t: 'month'; style: 'short' | 'long' | 'name' | 'longname' }
  | { t: 'day'; long: boolean }
  | { t: 'weekday'; long: boolean }
  | { t: 'hours'; long: boolean; elapsed: boolean }
  | { t: 'minutes'; long: boolean }
  | { t: 'seconds'; long: boolean; decimals: number }
  | { t: 'ampm' }
  | { t: 'text'; text: string }

/** split on `;` outside quotes and brackets */
function sections(code: string): string[] {
  const out: string[] = []
  let current = ''
  let quoted = false
  let bracket = false
  for (let i = 0; i < code.length; i++) {
    const c = code[i]
    if (c === '\\' && !quoted) {
      current += c + (code[i + 1] ?? '')
      i++
      continue
    }
    if (c === '"') quoted = !quoted
    else if (!quoted && c === '[') bracket = true
    else if (!quoted && c === ']') bracket = false
    if (c === ';' && !quoted && !bracket) {
      out.push(current)
      current = ''
      continue
    }
    current += c
  }
  out.push(current)
  return out
}

export function classifyFormat(rawCode: string): NumberFormat {
  const general: NumberFormat = {
    kind: 'general',
    styleXml: null,
    lossy: false,
    decimals: -1,
    grouping: false,
  }
  const code = rawCode.trim()
  if (!code || /^general$/i.test(code)) return general
  const parts = sections(code)
  let lossy = parts.length > 1
  let section = parts[0]

  // bracketed prefixes: colors and locale tags are dropped; [$sym-lcid]
  // carries a currency symbol; [h] / [m] / [s] are elapsed-time markers;
  // conditions ([>100]) have no mapping
  let currencySymbol: string | undefined
  // where a bracketed symbol sat relative to the digits, decided before the
  // brackets are stripped (`#,##0.00 [$€-407]` is a suffix)
  let bracketSymbolFirst: boolean | undefined
  let elapsed = false
  const firstDigit = section.search(/[0#?]/)
  section = section.replace(/\[([^\]]*)\]/g, (_, inner: string, offset: number) => {
    if (/^\$/.test(inner)) {
      const symbol = inner.slice(1).split('-')[0]
      if (symbol) {
        currencySymbol = symbol
        bracketSymbolFirst = firstDigit < 0 || offset < firstDigit
      }
      return ''
    }
    if (/^(h+|m+|s+)$/i.test(inner)) {
      elapsed = true
      return `[${inner}]`
    }
    if (/^[<>=]/.test(inner)) lossy = true
    // [Red], [Color10], [DBNum1] …
    else if (!/^(black|blue|cyan|green|magenta|red|white|yellow|color\s*\d+)$/i.test(inner))
      lossy = true
    return ''
  })

  if (section.trim() === '@') return { ...general, kind: 'text', lossy }

  // the code outside literals, for classification
  const bare = section
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/[_*]./g, '')
  if (/[yd]|h|s/i.test(bare.replace(/E[+-]/gi, '')) || (/m/i.test(bare) && !/[0#?]/.test(bare))) {
    const tokens = dateTokens(section)
    if (!tokens) return { ...general, lossy: true }
    const isDate = tokens.some(
      (tok) => tok.t === 'year' || tok.t === 'month' || tok.t === 'day' || tok.t === 'weekday',
    )
    if (elapsed && isDate) return { ...general, lossy: true }
    const kind: ValueKind = isDate ? 'date' : 'time'
    return {
      kind,
      styleXml: dateStyleXml(kind, tokens),
      lossy,
      decimals: -1,
      grouping: false,
      dateTokens: tokens,
    }
  }

  if (/\//.test(bare)) return { ...general, lossy: true } // fractions
  if (/[0#?],+(?![0#?])/.test(bare) && !/[0#?],+[0#?]/.test(bare)) {
    // trailing commas scale by thousands — not expressible
    return { ...general, lossy: true }
  }

  if (!currencySymbol) {
    const literal = /[$€£¥₩₹]/.exec(section)
    if (literal) currencySymbol = literal[0]
  }
  const decimalsMatch = /\.([0#?]+)/.exec(bare)
  const decimals = decimalsMatch ? decimalsMatch[1].length : 0
  const minDecimals = decimalsMatch ? (decimalsMatch[1].match(/0/g) ?? []).length : 0
  const integerPart = bare.split('.')[0]
  const grouping = /[0#?],[0#?]/.test(integerPart)
  const minInteger = (integerPart.match(/0/g) ?? []).length

  if (/E[+-]/i.test(bare)) {
    const exponent = /E[+-](0+)/i.exec(bare)
    return {
      kind: 'float',
      styleXml:
        '<number:number-style style:name="{{name}}">' +
        `<number:scientific-number number:decimal-places="${decimals}" number:min-integer-digits="${Math.max(1, minInteger)}" number:min-exponent-digits="${exponent ? exponent[1].length : 2}"/>` +
        '</number:number-style>',
      lossy,
      decimals,
      grouping: false,
    }
  }
  if (!/[0#?]/.test(bare)) return { ...general, lossy: true }

  const numberEl =
    `<number:number number:decimal-places="${decimals}" number:min-decimal-places="${minDecimals}"` +
    ` number:min-integer-digits="${minInteger}"${grouping ? ' number:grouping="true"' : ''}/>`

  if (bare.includes('%')) {
    return {
      kind: 'percentage',
      styleXml: `<number:percentage-style style:name="{{name}}">${numberEl}<number:text>%</number:text></number:percentage-style>`,
      lossy,
      decimals,
      grouping,
    }
  }
  if (currencySymbol) {
    const symbolFirst =
      bracketSymbolFirst ?? section.indexOf(currencySymbol) < section.search(/[0#?]/)
    const symbolEl = `<number:currency-symbol>${escText(currencySymbol)}</number:currency-symbol>`
    return {
      kind: 'currency',
      styleXml:
        `<number:currency-style style:name="{{name}}">` +
        (symbolFirst ? symbolEl + numberEl : numberEl + '<number:text> </number:text>' + symbolEl) +
        '</number:currency-style>',
      lossy,
      decimals,
      grouping,
      currencySymbol,
      currencyCode: CURRENCY_CODES[currencySymbol],
    }
  }
  return {
    kind: 'float',
    styleXml: `<number:number-style style:name="{{name}}">${numberEl}</number:number-style>`,
    lossy,
    decimals,
    grouping,
  }
}

/** tokenize a date/time section; null when something has no ODF element */
function dateTokens(section: string): DateToken[] | null {
  const raw: DateToken[] = []
  let i = 0
  const pushText = (text: string): void => {
    const last = raw[raw.length - 1]
    if (last && last.t === 'text') last.text += text
    else raw.push({ t: 'text', text })
  }
  while (i < section.length) {
    const rest = section.slice(i)
    const c = section[i]
    let m: RegExpExecArray | null
    if (c === '"') {
      const end = section.indexOf('"', i + 1)
      if (end < 0) return null
      pushText(section.slice(i + 1, end))
      i = end + 1
    } else if (c === '\\') {
      pushText(section[i + 1] ?? '')
      i += 2
    } else if (c === '_' || c === '*') {
      i += 2 // padding / fill characters
    } else if ((m = /^(AM\/PM|A\/P)/i.exec(rest))) {
      raw.push({ t: 'ampm' })
      i += m[0].length
    } else if ((m = /^y+/i.exec(rest))) {
      raw.push({ t: 'year', long: m[0].length > 2 })
      i += m[0].length
    } else if ((m = /^d+/i.exec(rest))) {
      const n = m[0].length
      raw.push(n >= 3 ? { t: 'weekday', long: n >= 4 } : { t: 'day', long: n === 2 })
      i += n
    } else if ((m = /^h+/i.exec(rest))) {
      raw.push({ t: 'hours', long: m[0].length >= 2, elapsed: false })
      i += m[0].length
    } else if ((m = /^s+(\.0+)?/i.exec(rest))) {
      const seconds = /^s+/i.exec(rest)![0]
      raw.push({ t: 'seconds', long: seconds.length >= 2, decimals: m[1] ? m[1].length - 1 : 0 })
      i += m[0].length
    } else if ((m = /^m+/i.exec(rest))) {
      const n = m[0].length
      // month by default; resolved to minutes below by context
      raw.push({
        t: 'month',
        style: n === 1 ? 'short' : n === 2 ? 'long' : n === 3 ? 'name' : 'longname',
      })
      i += n
    } else if ((m = /^\[(h+|m+|s+)\]/i.exec(rest))) {
      const unit = m[1][0].toLowerCase()
      if (unit !== 'h') return null
      raw.push({ t: 'hours', long: m[1].length >= 2, elapsed: true })
      i += m[0].length
    } else if (/[0#?.,%E]/.test(c) && c !== '.' && c !== ',') {
      return null // digits inside a date code (mixed) — not mappable
    } else {
      pushText(c)
      i++
    }
  }
  // m / mm right after an hour or right before a second is minutes
  const significant = (from: number, step: number): DateToken | undefined => {
    for (let k = from + step; k >= 0 && k < raw.length; k += step) {
      if (raw[k].t !== 'text') return raw[k]
    }
    return undefined
  }
  for (let k = 0; k < raw.length; k++) {
    const tok = raw[k]
    if (tok.t !== 'month' || (tok.style !== 'short' && tok.style !== 'long')) continue
    if (significant(k, -1)?.t === 'hours' || significant(k, 1)?.t === 'seconds') {
      raw[k] = { t: 'minutes', long: tok.style === 'long' }
    }
  }
  return raw
}

function dateStyleXml(kind: 'date' | 'time', tokens: DateToken[]): string {
  const element = kind === 'date' ? 'number:date-style' : 'number:time-style'
  const truncate = tokens.some((tok) => tok.t === 'hours' && tok.elapsed)
    ? ' number:truncate-on-overflow="false"'
    : ''
  let out = `<${element} style:name="{{name}}"${truncate}>`
  for (const tok of tokens) {
    switch (tok.t) {
      case 'year':
        out += `<number:year${tok.long ? ' number:style="long"' : ''}/>`
        break
      case 'month':
        out +=
          tok.style === 'short'
            ? '<number:month/>'
            : tok.style === 'long'
              ? '<number:month number:style="long"/>'
              : tok.style === 'name'
                ? '<number:month number:textual="true"/>'
                : '<number:month number:style="long" number:textual="true"/>'
        break
      case 'day':
        out += `<number:day${tok.long ? ' number:style="long"' : ''}/>`
        break
      case 'weekday':
        out += `<number:day-of-week${tok.long ? ' number:style="long"' : ''}/>`
        break
      case 'hours':
        out += `<number:hours${tok.long ? ' number:style="long"' : ''}/>`
        break
      case 'minutes':
        out += `<number:minutes${tok.long ? ' number:style="long"' : ''}/>`
        break
      case 'seconds':
        out += `<number:seconds${tok.long ? ' number:style="long"' : ''}${tok.decimals ? ` number:decimal-places="${tok.decimals}"` : ''}/>`
        break
      case 'ampm':
        out += '<number:am-pm/>'
        break
      case 'text':
        out += `<number:text>${escText(tok.text)}</number:text>`
        break
    }
  }
  return out + `</${element}>`
}

// -- values ---------------------------------------------------------------------

/**
 * Excel serial → `{date, time}` parts. 1900 system: serial 1 is 1900-01-01
 * and serial 60 is the phantom 1900-02-29 (Lotus' leap-year bug), so serials
 * from 61 on count from 1899-12-30 and earlier ones from 1899-12-31.
 * 1904 system: serial 0 is 1904-01-01. Null for negatives / non-finite.
 * The time of day is rounded to whole seconds for display and to
 * milliseconds for the stored value (`precise`).
 */
export function serialToDate(serial: number, date1904: boolean, precise = false): Date | null {
  if (!Number.isFinite(serial) || serial < 0 || serial > 2_958_465) return null
  let days = Math.floor(serial)
  const fraction = serial - days
  let epoch: number
  if (date1904) epoch = Date.UTC(1904, 0, 1)
  else if (days >= 61) epoch = Date.UTC(1899, 11, 30)
  else {
    // 1..59 → Jan 1..Feb 28; 60 (the phantom leap day) shows as Feb 28 too
    epoch = Date.UTC(1899, 11, 31)
    if (days === 60) days = 59
  }
  const ms = precise ? Math.round(fraction * 86_400_000) : Math.round(fraction * 86_400) * 1000
  return new Date(epoch + days * 86_400_000 + ms)
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0')

/** `2024-01-15`, `2024-01-15T12:30:00` or `2024-01-15T12:30:00.375` (xsd:dateTime) */
export function isoDateValue(date: Date): string {
  const day = `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
  const h = date.getUTCHours()
  const m = date.getUTCMinutes()
  const s = date.getUTCSeconds()
  const ms = date.getUTCMilliseconds()
  if (!h && !m && !s && !ms) return day
  const fraction = ms ? `.${pad(ms, 3)}`.replace(/0+$/, '') : ''
  return `${day}T${pad(h)}:${pad(m)}:${pad(s)}${fraction}`
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * The cell's display text (`text:p`). Readers recompute it from the value and
 * the data style; this is the cached rendering for ones that do not.
 */
export function displayText(value: number, format: NumberFormat, date1904: boolean): string {
  switch (format.kind) {
    case 'date':
    case 'time': {
      const date =
        format.kind === 'date'
          ? serialToDate(value, date1904)
          : new Date(Math.round(value * 86_400) * 1000)
      if (!date || !format.dateTokens) return String(value)
      const hasAmPm = format.dateTokens.some((tok) => tok.t === 'ampm')
      let out = ''
      for (const tok of format.dateTokens) {
        const hours = date.getUTCHours()
        switch (tok.t) {
          case 'year':
            out += tok.long ? pad(date.getUTCFullYear(), 4) : pad(date.getUTCFullYear() % 100)
            break
          case 'month': {
            const month = date.getUTCMonth()
            out +=
              tok.style === 'short'
                ? String(month + 1)
                : tok.style === 'long'
                  ? pad(month + 1)
                  : tok.style === 'name'
                    ? MONTHS[month].slice(0, 3)
                    : MONTHS[month]
            break
          }
          case 'day':
            out += tok.long ? pad(date.getUTCDate()) : String(date.getUTCDate())
            break
          case 'weekday':
            out += tok.long ? WEEKDAYS[date.getUTCDay()] : WEEKDAYS[date.getUTCDay()].slice(0, 3)
            break
          case 'hours': {
            const h = tok.elapsed ? Math.floor(value * 24) : hasAmPm ? hours % 12 || 12 : hours
            out += tok.long ? pad(h) : String(h)
            break
          }
          case 'minutes':
            out += tok.long ? pad(date.getUTCMinutes()) : String(date.getUTCMinutes())
            break
          case 'seconds':
            out += tok.long ? pad(date.getUTCSeconds()) : String(date.getUTCSeconds())
            break
          case 'ampm':
            out += hours < 12 ? 'AM' : 'PM'
            break
          case 'text':
            out += tok.text
            break
        }
      }
      return out
    }
    case 'percentage':
      return `${fixed(value * 100, format.decimals, format.grouping)}%`
    case 'currency': {
      const number = fixed(Math.abs(value), format.decimals, format.grouping)
      return `${value < 0 ? '-' : ''}${format.currencySymbol ?? ''}${number}`
    }
    case 'float':
      if (format.decimals >= 0 && format.styleXml && !format.styleXml.includes('scientific')) {
        return fixed(value, format.decimals, format.grouping)
      }
      return generalNumber(value)
    default:
      return generalNumber(value)
  }
}

function fixed(value: number, decimals: number, grouping: boolean): string {
  const text = value.toFixed(Math.max(0, decimals))
  if (!grouping) return text
  const [int, frac] = text.split('.')
  const sign = int.startsWith('-') ? '-' : ''
  const digits = sign ? int.slice(1) : int
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${sign}${grouped}${frac !== undefined ? '.' + frac : ''}`
}

/** Excel's General: up to 10 significant digits, no trailing zeros */
function generalNumber(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e11) return String(value)
  const precise = Number(value.toPrecision(10))
  return String(precise)
}
