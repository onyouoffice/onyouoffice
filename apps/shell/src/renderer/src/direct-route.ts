import type { WorkDocument, WorkDocumentKind } from '@genoffice/agent-core'

/**
 * The chat column's direct route: a typed message about the one document in
 * front goes to that document's own AI as typed, the way it would if the
 * reader had typed it into the editor. The chat's own model is not asked
 * first, so nothing is read twice and nothing is rewritten on the way.
 *
 * The route is decided without a model call. Whatever the rule cannot place
 * (several documents beside the chat, attached files, a kind not listed here)
 * goes to the chat's model, which instructs the editor AIs as before.
 */

/** document kinds whose AI takes a reader's message as typed */
export const DIRECT_ROUTE_KINDS: ReadonlySet<WorkDocumentKind> = new Set([
  'sheets',
  'docs',
  'slides',
])

/** main cuts an instruction at this length; a longer message keeps the chat's model */
export const DIRECT_ROUTE_MAX_CHARS = 8_000

export interface DirectRouteInput {
  /** the switch (CHAT_DIRECT_ROUTE_ENABLED) */
  enabled: boolean
  /** the chat is the column beside documents, not Home's own view */
  column: boolean
  /** the selected provider id */
  provider: string | undefined
  text: string
  /** skills and files attached to this message */
  skills: number
  files: number
  /** the documents open in this window, freshly listed */
  docs: readonly WorkDocument[]
  /**
   * The tab that was in front when Send was pressed, read before the listing
   * was awaited. The message goes to that document only: a tab switched to
   * meanwhile never gets it. Unknown (undefined) routes nothing.
   */
  sentTo: string | undefined
}

/**
 * The document a typed message goes straight to, or null when the chat's
 * model should take it.
 *
 * Onyou AI stays with the chat's model for now: its credit ledger opens a
 * turn on the chat's own request, and an editor run bills to that turn.
 */
export function directRouteTarget(input: DirectRouteInput): WorkDocument | null {
  if (!input.enabled || !input.column) return null
  if (!input.provider || input.provider === 'onyou') return null
  if (input.skills > 0 || input.files > 0) return null
  const text = input.text.trim()
  if (!text || text.length > DIRECT_ROUTE_MAX_CHARS) return null
  // a split shows two documents: which one is meant is the model's call
  const beside = input.docs.filter((doc) => doc.position !== 'background')
  if (beside.length !== 1) return null
  const doc = beside[0]!
  if (doc.position !== 'front' || !doc.worker || !DIRECT_ROUTE_KINDS.has(doc.kind)) return null
  // the front tab changed after Send: the chat's model decides instead
  if (!input.sentTo || doc.id !== input.sentTo) return null
  // New outputs and unnamed groups of files have no tab title to match.
  if (needsDocumentTools(text)) return null
  // naming another open document asks for more than the one in front
  if (input.docs.some((other) => other.id !== doc.id && mentionsDocument(text, other, doc))) {
    return null
  }
  return doc
}

// Prefer the chat's document tools for explicit file requests. A slide, a
// worksheet or a table can still be created inside the current document.
const EN_DOCUMENT =
  /\b(?:file|doc|document|report|workbook|spreadsheet|presentation|deck|docx|xlsx|pptx?|powerpoint|pdf)s?\b/g
// Allow a short description before the output, but keep "create a chart
// in this workbook" and "make this report shorter" with the current tab.
const EN_CREATE =
  /\b(?:new|another|separate|create|make|build|generate|draft|write|prepare|open|export) (?:(?!(?:in|to|for|on|from|of|this|the) )[\w-]+ ){0,4}$/
const KO_DOCUMENT =
  /문서|파일|보고서|통합 문서|스프레드시트|발표 ?자료|프레젠테이션|엑셀|파워포인트|(?<![가-힣])워드|docx|xlsx|pptx?|pdf/g
const KO_CREATE =
  /^(?:을|를|로|으로|도)? *(?:(?:하나|새로|따로|별도로|각각) *){0,3}(?:만들|만드|생성|작성|열어|저장)/

function needsDocumentTools(text: string): boolean {
  const message = text.toLowerCase().replace(/\s+/g, ' ')
  const english = [...message.matchAll(EN_DOCUMENT)]
  if (english.length > 1 && /\b(?:and|with|versus|vs)\b|[,+&]/.test(message)) return true
  for (const match of english) {
    if (match[0].endsWith('s')) return true
    if (EN_CREATE.test(message.slice(0, match.index))) return true
  }
  const korean = [...message.matchAll(KO_DOCUMENT)]
  if (korean.length > 1 && /와|과|하고|이랑|및|[,+&]/.test(message)) return true
  const last = korean.at(-1)
  if (!last) return false
  const before = message.slice(0, last.index)
  const after = message.slice(last.index + last[0].length)
  return (
    /(?:새|새로운|다른|별도(?:의)?|여러|모든|각|두|세|양쪽|두 개의|\d+개의) *$/.test(before) ||
    /^(?:들| *(?:두|세|네|\d+) *개)/.test(after) ||
    KO_CREATE.test(after)
  )
}

/** shortest file-name stem that counts as naming a document ("q3" yes, "a" no) */
const MIN_STEM_CHARS = 2

/** `text` names `other` by its title or its title without the extension */
function mentionsDocument(text: string, other: WorkDocument, front: WorkDocument): boolean {
  const haystack = text.toLowerCase()
  const title = other.title.trim().toLowerCase()
  if (!title || title === front.title.trim().toLowerCase()) return false
  if (haystack.includes(title)) return true
  const dot = title.lastIndexOf('.')
  const stem = dot > 0 ? title.slice(0, dot) : ''
  // a stem the front document shares ("sales.csv" beside "sales.xlsx") names neither
  if (stem.length < MIN_STEM_CHARS || front.title.trim().toLowerCase().startsWith(`${stem}.`)) {
    return false
  }
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(stem)}($|[^\\p{L}\\p{N}])`, 'u').test(
    haystack,
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// One level of balanced parens in the href, like the Markdown renderer's own
// pattern: a sheet named `Data (2)` arrives as sheetnav://Data%20(2)!B2.
const EDITOR_LINK_RE = /\[([^\]\n]+)\]\(([a-z]+nav):\/\/(?:[^\s()]|\([^\s()]*\))*\)/g

/**
 * An editor AI links cells, blocks and slides with its own nav schemes
 * (sheetnav://, docnav://…), which only that editor's panel can follow. In
 * the chat column they would print as raw markdown, so they become their
 * label. File links (filenav://) work in the chat and stay.
 */
export function flattenEditorLinks(text: string): string {
  return text.replace(EDITOR_LINK_RE, (whole, label: string, scheme: string) =>
    scheme === 'filenav' ? whole : label,
  )
}
