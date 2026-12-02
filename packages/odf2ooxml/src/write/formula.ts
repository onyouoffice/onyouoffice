/**
 * OOXML (A1) formula → OpenFormula (`of:=`) translation for the .xlsx → .ods
 * export. It is the mirror of the import-side translator in
 * apps/sheets/native/xlsx-engine/src/odf.rs, and follows the same rule: a
 * construct this cannot prove correct returns null, and the caller writes the
 * cell's cached value alone (counted in `dropped`).
 *
 * What translates:
 * - references: `A1` → `[.A1]`, `$A$1` → `[.$A$1]`, `A1:B2` → `[.A1:.B2]`,
 *   whole columns / rows (`A:C`, `1:5`), sheet-qualified ones
 *   (`Data!A1:B2` → `[$Data.A1:.B2]`, `'My Sheet'!A1` → `[$'My Sheet'.A1]`);
 * - the argument separator `,` → `;` inside function calls;
 * - string literals (copied verbatim, `""` escapes included), numbers,
 *   operators, `TRUE` / `FALSE` (→ `TRUE()` / `FALSE()`);
 * - functions from an allowlist whose OpenFormula name and semantics match
 *   Excel's (the `_xlfn.` future-function prefix is stripped when the rest is
 *   on the list); Excel-only ones get LibreOffice's `COM.MICROSOFT.` name.
 *
 * What gives up: defined names, structured / external references (`[`),
 * 3-D references (`Sheet1:Sheet3!A1`), array constants, error literals
 * (`#N/A`), the union and intersection operators, the implicit-intersection
 * `@`, dotted function names (the importer refuses a `.` outside a bracket),
 * and any function off the list.
 */

export interface FormulaShift {
  /** rows / columns to move relative references by (shared-formula followers) */
  rows: number
  cols: number
}

const MAX_COL = 16_384
const MAX_ROW = 1_048_576

/**
 * Functions spelled and behaving the same in Excel and OpenFormula. CEILING /
 * FLOOR (different argument rules), dotted names (STDEV.S …) and the
 * locale-sensitive TEXT are deliberately absent.
 */
const FUNCTIONS = new Set([
  'ABS',
  'ACOS',
  'AND',
  'ASIN',
  'ATAN',
  'ATAN2',
  'AVERAGE',
  'AVERAGEA',
  'AVERAGEIF',
  'AVERAGEIFS',
  'CHAR',
  'CHOOSE',
  'CLEAN',
  'CODE',
  'COLUMN',
  'COLUMNS',
  'CONCATENATE',
  'COS',
  'COUNT',
  'COUNTA',
  'COUNTBLANK',
  'COUNTIF',
  'COUNTIFS',
  'DATE',
  'DATEVALUE',
  'DAY',
  'DAYS',
  'DEGREES',
  'EDATE',
  'EOMONTH',
  'EVEN',
  'EXACT',
  'EXP',
  'FACT',
  'FIND',
  'HLOOKUP',
  'HOUR',
  'IF',
  'IFERROR',
  'IFNA',
  'INDEX',
  'INT',
  'ISBLANK',
  'ISERR',
  'ISERROR',
  'ISEVEN',
  'ISLOGICAL',
  'ISNA',
  'ISNONTEXT',
  'ISNUMBER',
  'ISODD',
  'ISTEXT',
  'LARGE',
  'LEFT',
  'LEN',
  'LN',
  'LOG',
  'LOG10',
  'LOOKUP',
  'LOWER',
  'MATCH',
  'MAX',
  'MAXA',
  'MEDIAN',
  'MID',
  'MIN',
  'MINA',
  'MINUTE',
  'MOD',
  'MONTH',
  'N',
  'NETWORKDAYS',
  'NOT',
  'NOW',
  'ODD',
  'OR',
  'PI',
  'PMT',
  'FV',
  'PV',
  'NPER',
  'RATE',
  'NPV',
  'POWER',
  'PRODUCT',
  'PROPER',
  'RADIANS',
  'RAND',
  'RANDBETWEEN',
  'RANK',
  'REPLACE',
  'REPT',
  'RIGHT',
  'ROUND',
  'ROUNDDOWN',
  'ROUNDUP',
  'ROW',
  'ROWS',
  'SEARCH',
  'SECOND',
  'SIGN',
  'SIN',
  'SMALL',
  'SQRT',
  'STDEV',
  'STDEVA',
  'STDEVP',
  'SUBSTITUTE',
  'SUBTOTAL',
  'SUM',
  'SUMIF',
  'SUMIFS',
  'SUMPRODUCT',
  'SUMSQ',
  'T',
  'TAN',
  'TIME',
  'TIMEVALUE',
  'TODAY',
  'TRIM',
  'TRUNC',
  'UPPER',
  'VALUE',
  'VAR',
  'VARA',
  'VARP',
  'VLOOKUP',
  'WEEKDAY',
  'WORKDAY',
  'XOR',
  'YEAR',
  'IFS',
  'SWITCH',
  'MAXIFS',
  'MINIFS',
  'CONCAT',
  'TEXTJOIN',
])

/**
 * Excel functions OpenFormula does not define. LibreOffice reads and writes
 * them under the `COM.MICROSOFT.` namespace (its ODFF name table); written
 * bare they evaluate to #NAME? there.
 */
const ODF_NAMES: Record<string, string> = {
  CONCAT: 'COM.MICROSOFT.CONCAT',
  TEXTJOIN: 'COM.MICROSOFT.TEXTJOIN',
  IFS: 'COM.MICROSOFT.IFS',
  SWITCH: 'COM.MICROSOFT.SWITCH',
  MAXIFS: 'COM.MICROSOFT.MAXIFS',
  MINIFS: 'COM.MICROSOFT.MINIFS',
}

/** `_xlfn.` names whose OpenFormula spelling is the bare name */
const FUTURE_PREFIX = /^_xlfn\.|^_xlws\./i

interface CellPart {
  colAbs: boolean
  col: number | null
  rowAbs: boolean
  row: number | null
}

/**
 * Translate one formula (with or without its leading `=`) into the
 * `of:=…` attribute value, or null when it cannot be proven correct.
 */
export function toOpenFormula(
  formula: string,
  shift: FormulaShift = { rows: 0, cols: 0 },
): string | null {
  const source = formula.trim().replace(/^=/, '')
  if (!source) return null
  let out = ''
  let i = 0
  // the kind of each open parenthesis: a function call (',' separates
  // arguments) or a plain group (',' would be the union operator)
  const parens: Array<'call' | 'group'> = []
  // whether the last significant token ended an operand (for spotting the
  // space-as-intersection operator)
  let lastOperand = false
  let pendingSpace = false

  const emitOperand = (text: string): void => {
    if (pendingSpace && lastOperand) throw new Untranslatable()
    out += text
    lastOperand = true
    pendingSpace = false
  }
  const emitOperator = (text: string): void => {
    out += text
    lastOperand = false
    pendingSpace = false
  }

  try {
    while (i < source.length) {
      const rest = source.slice(i)
      const c = source[i]
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t') {
        out += ' '
        pendingSpace = true
        i++
        continue
      }
      if (c === '"') {
        const end = stringEnd(source, i)
        if (end < 0) return null
        emitOperand(source.slice(i, end))
        i = end
        continue
      }
      if (c === "'") {
        // 'Quoted Sheet'!ref
        const quoted = /^'((?:[^']|'')+)'!/.exec(rest)
        if (!quoted) return null
        const sheet = quoted[1].replace(/''/g, "'")
        i += quoted[0].length
        const ref = readReference(source.slice(i), shift)
        if (!ref) return null
        emitOperand(withSheet(sheet, ref.text))
        i += ref.length
        continue
      }
      if (c === '(') {
        if (pendingSpace && lastOperand) return null
        parens.push('group')
        emitOperator('(')
        i++
        continue
      }
      if (c === ')') {
        if (!parens.pop()) return null
        out += ')'
        lastOperand = true
        pendingSpace = false
        i++
        continue
      }
      if (c === ',') {
        if (parens[parens.length - 1] !== 'call') return null
        emitOperator(';')
        i++
        continue
      }
      if ('+-*/^&=<>%'.includes(c)) {
        // `%` is postfix: it keeps the operand open
        const wasOperand: boolean = lastOperand
        emitOperator(c)
        if (c === '%') lastOperand = wasOperand
        i++
        continue
      }
      // 3-D reference (Sheet1:Sheet3!A1) — no single-sheet spelling
      if (/^[A-Za-z_][\w.]*:[A-Za-z_][\w.]*!/.test(rest)) return null
      // unquoted sheet name
      const sheetMatch = /^([A-Za-z_\u00C0-\uFFFF][\w.\u00C0-\uFFFF]*)!/.exec(rest)
      if (sheetMatch) {
        i += sheetMatch[0].length
        const ref = readReference(source.slice(i), shift)
        if (!ref) return null
        emitOperand(withSheet(sheetMatch[1], ref.text))
        i += ref.length
        continue
      }
      // function call
      const call = /^([A-Za-z_][A-Za-z0-9_.]*)\(/.exec(rest)
      if (call) {
        const name = call[1].replace(FUTURE_PREFIX, '').toUpperCase()
        if (name.includes('.') || !FUNCTIONS.has(name)) return null
        if (pendingSpace && lastOperand) return null
        out += `${ODF_NAMES[name] ?? name}(`
        parens.push('call')
        lastOperand = false
        pendingSpace = false
        i += call[0].length
        continue
      }
      // a reference on the current sheet
      const ref = readReference(rest, shift)
      if (ref) {
        emitOperand(`[${ref.text}]`)
        i += ref.length
        continue
      }
      // a number
      const number = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(rest)
      if (number) {
        const text = number[0].startsWith('.') ? `0${number[0]}` : number[0]
        emitOperand(text.replace(/\.(?!\d)/, ''))
        i += number[0].length
        continue
      }
      const bool = /^(TRUE|FALSE)(?![\w.(])/i.exec(rest)
      if (bool) {
        emitOperand(`${bool[1].toUpperCase()}()`)
        i += bool[0].length
        continue
      }
      // a defined name, error literal, array constant, structured reference,
      // `@`, `!`, a bare `:` between expressions … — nothing provable
      return null
    }
  } catch (err) {
    if (err instanceof Untranslatable) return null
    throw err
  }
  if (parens.length > 0) return null
  return `of:=${out.trim()}`
}

class Untranslatable extends Error {}

/** index just past the closing quote of the literal opening at `open`, or -1 */
function stringEnd(text: string, open: number): number {
  let i = open + 1
  while (i < text.length) {
    if (text[i] === '"') {
      if (text[i + 1] === '"') {
        i += 2
        continue
      }
      return i + 1
    }
    i++
  }
  return -1
}

/** `[$Sheet.A1:.B2]` from a sheet name and a bracket body `.A1:.B2` */
function withSheet(sheet: string, body: string): string {
  if (!sheet || /[[\]]/.test(sheet)) throw new Untranslatable()
  const plain = /^[A-Za-z_][A-Za-z0-9_]*$/.test(sheet)
  const name = plain ? sheet : `'${sheet.replace(/'/g, "''")}'`
  return `[$${name}${body}]`
}

/**
 * Read a reference at the start of `text`: a cell or a cell range, a column
 * range or a row range. Returns the bracket body (`.A1:.B2`) and the length
 * consumed, or null when `text` does not start with a reference. A reference
 * that parses but falls off the grid after a shift throws Untranslatable.
 */
function readReference(text: string, shift: FormulaShift): { text: string; length: number } | null {
  const cell =
    /^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})(?::(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7}))?(?![\w.(!])/.exec(
      text,
    )
  if (cell) {
    const first = shiftPart(
      {
        colAbs: cell[1] === '$',
        col: colNumber(cell[2]),
        rowAbs: cell[3] === '$',
        row: Number(cell[4]),
      },
      shift,
    )
    let body = `.${partText(first)}`
    if (cell[6]) {
      const second = shiftPart(
        {
          colAbs: cell[5] === '$',
          col: colNumber(cell[6]),
          rowAbs: cell[7] === '$',
          row: Number(cell[8]),
        },
        shift,
      )
      body += `:.${partText(second)}`
    }
    return { text: body, length: cell[0].length }
  }
  const columns = /^(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})(?![\w.(!])/.exec(text)
  if (columns) {
    const a = shiftPart(
      { colAbs: columns[1] === '$', col: colNumber(columns[2]), rowAbs: false, row: null },
      shift,
    )
    const b = shiftPart(
      { colAbs: columns[3] === '$', col: colNumber(columns[4]), rowAbs: false, row: null },
      shift,
    )
    return { text: `.${partText(a)}:.${partText(b)}`, length: columns[0].length }
  }
  const rows = /^(\$?)(\d{1,7}):(\$?)(\d{1,7})(?![\w.(!])/.exec(text)
  if (rows) {
    const a = shiftPart(
      { colAbs: false, col: null, rowAbs: rows[1] === '$', row: Number(rows[2]) },
      shift,
    )
    const b = shiftPart(
      { colAbs: false, col: null, rowAbs: rows[3] === '$', row: Number(rows[4]) },
      shift,
    )
    return { text: `.${partText(a)}:.${partText(b)}`, length: rows[0].length }
  }
  return null
}

function shiftPart(part: CellPart, shift: FormulaShift): CellPart {
  const out = { ...part }
  if (out.col !== null && !out.colAbs) out.col += shift.cols
  if (out.row !== null && !out.rowAbs) out.row += shift.rows
  if (out.col !== null && (out.col < 1 || out.col > MAX_COL)) throw new Untranslatable()
  if (out.row !== null && (out.row < 1 || out.row > MAX_ROW)) throw new Untranslatable()
  return out
}

function partText(part: CellPart): string {
  let out = ''
  if (part.col !== null) out += `${part.colAbs ? '$' : ''}${colLetters(part.col)}`
  if (part.row !== null) out += `${part.rowAbs ? '$' : ''}${part.row}`
  return out
}

export function colNumber(letters: string): number {
  let n = 0
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}

export function colLetters(n: number): string {
  let out = ''
  let rest = n
  while (rest > 0) {
    const r = (rest - 1) % 26
    out = String.fromCharCode(65 + r) + out
    rest = Math.floor((rest - 1) / 26)
  }
  return out
}

/** `B12` → {col: 2, row: 12}; null for anything else */
export function parseCellRef(ref: string): { col: number; row: number } | null {
  const match = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})$/.exec(ref.trim())
  if (!match) return null
  const col = colNumber(match[1])
  const row = Number(match[2])
  if (col < 1 || col > MAX_COL || row < 1 || row > MAX_ROW) return null
  return { col, row }
}
