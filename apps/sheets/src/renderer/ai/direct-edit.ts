import {
  streamText,
  type AgentLoopEvents,
  type AgentTransport,
  type AgentToolCall,
} from '@genoffice/agent-core'
import {
  parseAddress,
  parseRange,
  rangeAddresses,
  rangeCellCount,
} from '@genoffice/xlsx-gateway/domain/cell-address'
import type { WorkbookOperation } from '@genoffice/xlsx-gateway/domain/workbook-dsl'
import { executeWorkbookTool, type SheetsSkillDeps, type ToolExecution } from './tools'
import {
  STYLE_PROMPT,
  interpretStyle,
  type StyleIntent,
  type TextStyle as Style,
} from './style-intent'

export interface DirectEdit {
  intent?: StyleIntent
  writes: [string, string | number][]
  style: [string, Style] | null
  table?: boolean
  sum?: { address: string; formula: string; sources: string[] }
  formatted: string[]
  addresses: string[]
}

function valid(cell: string): boolean {
  if (!/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(cell)) return false
  const { row, column } = parseAddress(cell)
  return row < 1048576 && column < 16384
}

function literal(raw: string): string | number | null {
  if (/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(raw)) {
    return raw.replace('.', '').length <= 15 && String(Number(raw)) === raw ? Number(raw) : null
  }
  if (
    /^(?:true|false|null|today|now|date|time|blank|empty|오늘|현재|날짜|시간|합계값|빈칸|공백)$/i.test(
      raw,
    )
  )
    return null
  return /^[a-zA-Z가-힣]{1,40}$/.test(raw) ? raw : null
}

function boundedRange(range: string, limit: number) {
  const ends = range.split(':')
  if (ends.length > 2 || !ends.every(valid)) return null
  const bounds = parseRange(range)
  const first = parseAddress(ends[0]!)
  if (
    first.row !== bounds.startRow ||
    first.column !== bounds.startColumn ||
    rangeCellCount(bounds) > limit
  )
    return null
  return bounds
}

// The user supplies every row, cell and destination. No inference about
// headers, currency, missing cells or the extent of a pasted table.
function explicitTable(input: string): DirectEdit | null {
  const [heading, ...rows] = input.split(/\r?\n/)
  const match =
    /^(?:([a-z0-9]+:[a-z0-9]+)에 다음 표를 입력해\s*(?:줘|주세요)|(?:put|insert) (?:this|the following) table (?:in|into) ([a-z0-9]+:[a-z0-9]+))[.:]?$/i.exec(
      heading!.trim(),
    )
  if (!match || rows.length < 2) return null
  const bounds = boundedRange((match[1] ?? match[2])!.toUpperCase(), 64)
  if (
    !bounds ||
    bounds.endRow - bounds.startRow + 1 !== rows.length ||
    bounds.startColumn === bounds.endColumn
  )
    return null
  const addresses = rangeAddresses(bounds)
  const writes: DirectEdit['writes'] = []
  const separator = rows[0]!.includes('\t') ? '\t' : '|'
  for (const row of rows) {
    const cells = row.split(separator)
    if (cells.length !== bounds.endColumn - bounds.startColumn + 1) return null
    for (const cell of cells) {
      const raw = cell.trim()
      const value =
        literal(raw) ??
        (/^[a-zA-Z가-힣]+(?: [a-zA-Z가-힣]+){1,4}$/.test(raw) && raw.length <= 40 ? raw : null)
      if (value === null) return null
      writes.push([addresses[writes.length]!, value])
    }
  }
  return { table: true, writes, style: null, formatted: [], addresses }
}

function explicitSum(input: string): DirectEdit | null {
  const match = /^(?:set ([a-z0-9]+) to |([a-z0-9]+)에\s*)=sum\(([a-z0-9]+:[a-z0-9]+)\)(.*)$/i.exec(
    input,
  )
  if (
    !match ||
    (match[1] ? match[4] !== '' : !/^(?:을|를)?\s*입력해\s*(?:줘|주세요)?$/.test(match[4]!))
  )
    return null
  const address = (match[1] ?? match[2])!.toUpperCase()
  const range = match[3]!.toUpperCase()
  const bounds = boundedRange(range, 64)
  if (!valid(address) || !bounds) return null
  const sources = rangeAddresses(bounds)
  if (sources.includes(address)) return null
  return {
    sum: { address, formula: '=SUM(' + range + ')', sources },
    addresses: [address],
    writes: [],
    style: null,
    formatted: [],
  }
}

// Only explicit assignments and a single positive style request. All other
// instructions retain the workbook agent's full context and tools.
export function parseDirectEdit(text: string): DirectEdit | null {
  if (text.length > 2048) return null
  if (/[\r\n]/.test(text)) return explicitTable(text)
  if (text.length > 512) return null
  const input = text.trim().replace(/[.!]$/, '').trim()
  if (input.includes('=')) return explicitSum(input)
  const update =
    /^([a-zA-Z0-9]+)(?:을|를)\s+([0-9.]+)(?:으)?로\s+(?:바꿔|변경해|수정해)\s*(?:줘|주세요)?$/.exec(
      input,
    )
  if (update) return parseDirectEdit('Set ' + update[1] + ' to ' + update[2])
  const ko =
    /^(?:(.+?)\s*입력(?:하고|한 뒤|한 후)\s+)?([a-zA-Z0-9:]+)(?:을|를)?\s+(굵게|기울임꼴로|밑줄)(?:\s*해\s*(?:줘|주세요)?)?$/.exec(
      input,
    )
  const en = /^(?:set (.+?) and )?make ([a-z0-9:]+) (bold|italic|underlined)$/i.exec(input)
  const formatting = ko ?? en
  const assignments = formatting
    ? formatting[1]
    : (/^(.+?)\s*입력해\s*(?:줘|주세요)?$/.exec(input) ?? /^set (.+)$/i.exec(input))?.[1]
  if (!formatting && !assignments) return null
  const entries = assignments?.split(',') ?? []
  const writes: DirectEdit['writes'] = []
  for (const entry of entries) {
    const match = /^([a-zA-Z0-9]+)(?:에\s*|\s+to\s+)(.+)$/i.exec(entry.trim())
    if (!match) return null
    const cell = match[1]!.toUpperCase()
    let raw = match[2]!
    // A word like 가을 can end in what looks like an object marker. Never
    // remove a syllable unless the preceding sound supports that reading.
    if (/^[a-zA-Z0-9]+에/.test(match[0]) && /[을를]$/.test(raw)) {
      const before = raw.at(-2)
      if (!before) return null
      if (/[가-힣]/.test(before)) {
        const hasFinal = (before.charCodeAt(0) - 0xac00) % 28 !== 0
        if (hasFinal !== raw.endsWith('을')) return null
      } else if (!/[0-9]/.test(before)) return null
      raw = raw.slice(0, -1)
    }
    const value = literal(raw)
    if (writes.length >= 8 || !valid(cell) || value === null || writes.some(([a]) => a === cell))
      return null
    writes.push([cell, value])
  }
  let style: DirectEdit['style'] = null
  let formatted: string[] = []
  if (formatting) {
    const range = formatting[2]!.toUpperCase()
    const bounds = boundedRange(range, 32)
    if (!bounds) return null
    const name = formatting[3]!.toLowerCase()
    style = [
      range,
      name === '굵게' || name === 'bold'
        ? 'bold'
        : name === '밑줄' || name === 'underlined'
          ? 'underline'
          : 'italic',
    ]
    formatted = rangeAddresses(bounds)
  }
  return {
    writes,
    style,
    formatted,
    addresses: [...new Set([...writes.map(([a]) => a), ...formatted])],
  }
}

const system =
  'Parse the explicit spreadsheet edits. Return only JSON {"writes":[["A1","Title"],["B2",10]],"style":["A1:B2","bold"]}. Keep exact values in instruction order, numbers as numbers, uppercase addresses. Use [] for no writes, null for no style. Style is bold, italic or underline. Occupied cells may be explicitly overwritten. Never infer other edits. For ambiguous requests return {}.'

export function matchesEdit(edit: DirectEdit, reply: string): boolean {
  try {
    const result = JSON.parse(
      reply.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i, '$1'),
    )
    return (
      Object.keys(result).length === 2 &&
      JSON.stringify(result.writes) === JSON.stringify(edit.writes) &&
      JSON.stringify(result.style) === JSON.stringify(edit.style)
    )
  } catch {
    return false
  }
}

// Mixed unquoted text is only a literal label in an explicit label/value
// pair. A number elsewhere must not grant unrelated text writes a shortcut.
function isLiteralEdit(edit: DirectEdit) {
  if (edit.table || edit.writes.every(([, value]) => typeof value === 'number')) return true
  if (edit.writes.length % 2 !== 0) return false
  for (let i = 0; i < edit.writes.length; i += 2) {
    const [label, name] = edit.writes[i]!
    const [amount, value] = edit.writes[i + 1]!
    if (typeof name !== 'string' || typeof value !== 'number') return false
    const left = parseAddress(label)
    const right = parseAddress(amount)
    if (left.row !== right.row || left.column + 1 !== right.column) return false
  }
  return true
}

interface Request {
  transport: AgentTransport
  signal: AbortSignal
  events: AgentLoopEvents<unknown>
  instruction: string
  edit: DirectEdit
  sheetId: string
  occupied: string[]
  current: () => boolean
  deps: SheetsSkillDeps
  verified: (style: Style | undefined) => boolean
  clarify?: string
  changed: () => boolean
  failure: string
  mismatch: string
  stale: string
  review: string
  summary: string
}

// Only a pre-edit AGENT decision hands back the original request. No write is
// replayed after dispatch. Only the locally bounded operations can
// reach the regular schema, redaction guard, apply queue and undo journal.
export async function runDirectEdit(req: Request) {
  const { edit, signal, events, sheetId } = req
  if (signal.aborted) return null
  const { intent } = edit
  let style = edit.style
  const needsModel = !!intent || !isLiteralEdit(edit)
  if (needsModel) {
    const reply = await streamText({
      transport: req.transport,
      signal,
      system: intent ? STYLE_PROMPT : system,
      user: JSON.stringify(
        intent
          ? { instruction: req.instruction, target: intent.range }
          : {
              instruction: req.instruction,
              targets: edit.addresses,
              occupied: req.occupied,
            },
      ),
      extract: (text) => ({ text }),
      maxChars: intent ? 64 : 2048,
      onUsage: (usage) => events.onUsage?.(usage),
    })
    if (signal.aborted) return null
    if (reply.status !== 'complete') throw new Error(reply.error || req.failure)
    if (intent) {
      if (reply.text.trim() === 'AGENT') {
        if (!req.current()) throw new Error(req.stale)
        return { route: 'agent' as const }
      }
      const decision = interpretStyle(intent, reply.text)
      if (!decision) return { text: req.clarify ?? req.mismatch }
      style = [intent.range, decision]
    } else if (!matchesEdit(edit, reply.text)) throw new Error(req.mismatch)
  }
  if (!req.current()) throw new Error(req.stale)
  const operations: WorkbookOperation[] = edit.writes.map(([address, value]) => ({
    op: 'set_cell',
    sheetId,
    address,
    value,
  }))
  if (edit.sum)
    operations.push({
      op: 'set_formula',
      sheetId,
      address: edit.sum.address,
      formula: edit.sum.formula,
    })
  if (style)
    operations.push({
      op: 'format_range',
      sheetId,
      range: style[0],
      format: { [style[1]]: true },
    })
  const call: AgentToolCall = {
    id: crypto.randomUUID(),
    name: 'propose_operations',
    input: { operations, summary: edit.addresses.join(', ') },
  }
  events.onToolStart?.(call)
  let execution: ToolExecution
  try {
    execution = await executeWorkbookTool(call, req.deps, signal)
  } catch {
    execution = { mutated: req.changed(), isError: true, summary: req.failure, output: req.failure }
  }
  // A partial apply must keep its undo entry and its place in history even
  // if read-back failed. Do not put previous cell contents into future turns.
  let verified = false
  if (execution.mutated && !execution.isError) {
    try {
      verified = req.verified(style?.[1])
    } catch {
      // The workbook may have closed during apply.
    }
  }
  const text = verified ? req.summary : execution.mutated ? req.review : req.failure
  events.onToolExecuted?.({ call, execution: { ...execution, output: text, isError: !verified } })
  if (!execution.mutated) throw new Error(req.failure)
  return { call, text, verified }
}
