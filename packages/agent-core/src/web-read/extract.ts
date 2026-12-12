/**
 * Lightweight HTML → readable Markdown-ish text, in pure TypeScript.
 *
 * Not a full HTML parser: a tolerant tokenizer plus a tag stack is enough to
 * drop scripts, styles and page chrome (nav, footer, aside...), keep headings,
 * paragraphs, lists, links, code and tables, and pull out the <title>. When a
 * page has <main> or <article>, only that part is kept.
 */

/** Page titles longer than this are cut (they go outside the text cap). */
export const TITLE_MAX_CHARS = 300

/** Deepest list level rendered; deeper lists render at this level. */
export const LIST_MAX_DEPTH = 8

/** Default extraction cap: rendering stops once this many characters are collected. */
export const EXTRACT_MAX_CHARS = 1_000_000

export interface ExtractedPage {
  title: string
  text: string
  /** extraction stopped at the character cap; the page has more text */
  capped: boolean
}

/** Elements whose whole subtree is dropped. */
const SKIP_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'noscript',
  'svg',
  'math',
  'template',
  'iframe',
  'object',
  'embed',
  'canvas',
  'title',
  'textarea',
  'nav',
  'footer',
  'aside',
  'button',
  'select',
  'dialog',
])

/** Elements whose body is raw text up to the matching close tag. */
const RAW_TEXT_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'textarea',
  'title',
  'xmp',
  'noscript',
  'iframe',
  'noembed',
  'noframes',
])

const VOID_TAGS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
])

const BLOCK_TAGS: ReadonlySet<string> = new Set([
  'address',
  'article',
  'blockquote',
  'body',
  'dd',
  'details',
  'div',
  'dl',
  'dt',
  'figcaption',
  'figure',
  'header',
  'hr',
  'html',
  'li',
  'main',
  'ol',
  'p',
  'section',
  'summary',
  'table',
  'tbody',
  'thead',
  'tfoot',
  'tr',
  'ul',
])

/** ARIA roles that mark page chrome, dropped like <nav>. */
const SKIP_ROLES: ReadonlySet<string> = new Set([
  'navigation',
  'banner',
  'contentinfo',
  'complementary',
  'search',
  'dialog',
  'alert',
])

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  shy: '\u00ad',
  zwnj: '\u200c',
  zwj: '\u200d',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  bull: '•',
  middot: '·',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  sbquo: '‚',
  ldquo: '“',
  rdquo: '”',
  bdquo: '„',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  plusmn: '±',
  times: '×',
  divide: '÷',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  sect: '§',
  para: '¶',
  larr: '←',
  rarr: '→',
  uarr: '↑',
  darr: '↓',
  hearts: '♥',
  iexcl: '¡',
  iquest: '¿',
}

export function decodeEntities(text: string): string {
  return text.replace(
    /&(#[xX][0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});?/g,
    (m, body: string) => {
      if (body.startsWith('#')) {
        const code =
          body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1))
        if (
          !Number.isFinite(code) ||
          code <= 0 ||
          code > 0x10ffff ||
          (code >= 0xd800 && code <= 0xdfff)
        ) {
          return '�'
        }
        return String.fromCodePoint(code)
      }
      const named = NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()]
      return named ?? m
    },
  )
}

interface Tag {
  name: string
  closing: boolean
  selfClosing: boolean
  attrs: Record<string, string>
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let match: RegExpExecArray | null
  while ((match = re.exec(source))) {
    const name = (match[1] as string).toLowerCase()
    if (!(name in attrs)) attrs[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '')
  }
  return attrs
}

/** Collapse runs of whitespace the way HTML rendering does. */
function collapse(text: string): string {
  return text.replace(/[\t\n\f\r ]+/g, ' ')
}

function safeHref(href: string | undefined, base: URL | undefined): string | null {
  if (!href) return null
  try {
    const url = base ? new URL(href, base) : new URL(href)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

/** ASCII-only lowercase: same length as the input, so indexes stay valid (unlike toLowerCase). */
function asciiLower(text: string): string {
  return text.replace(/[A-Z]+/g, (run) => run.toLowerCase())
}

function isNameEnd(ch: string | undefined): boolean {
  return ch === undefined || ch === '>' || ch === '/' || /\s/.test(ch)
}

/** Index of the next `<name` opening tag (whole tag name) in `lower` from `from`, or -1. */
function findOpenTag(lower: string, name: string, from: number): number {
  const needle = `<${name}`
  for (let at = lower.indexOf(needle, from); at >= 0; at = lower.indexOf(needle, at + 1)) {
    if (isNameEnd(lower[at + needle.length])) return at
  }
  return -1
}

/** [start, end) of the next `</name ... >` in `lower` from `from`, or null. */
function findCloseTag(lower: string, name: string, from: number): [number, number] | null {
  const needle = `</${name}`
  for (let at = lower.indexOf(needle, from); at >= 0; at = lower.indexOf(needle, at + 1)) {
    if (!isNameEnd(lower[at + needle.length])) continue
    const gt = lower.indexOf('>', at + needle.length)
    return gt < 0 ? null : [at, gt + 1]
  }
  return null
}

/** Find the first <title> (raw text) anywhere in the document. Linear scan, no regex. */
function findTitle(html: string, lower: string): string {
  const open = findOpenTag(lower, 'title', 0)
  if (open < 0) return ''
  const start = tagEnd(html, open + 6)
  if (start < 0) return ''
  const close = findCloseTag(lower, 'title', start)
  const raw = html.slice(
    start,
    Math.min(close ? close[0] : html.length, start + TITLE_MAX_CHARS * 4),
  )
  const title = collapse(decodeEntities(raw)).trim()
  return title.length > TITLE_MAX_CHARS ? `${title.slice(0, TITLE_MAX_CHARS).trimEnd()}…` : title
}

/** href of the first <base> tag, if any. Linear scan, no regex. */
function findBaseHref(html: string, lower: string): string | undefined {
  const open = findOpenTag(lower, 'base', 0)
  if (open < 0) return undefined
  const end = tagEnd(html, open + 5)
  if (end < 0) return undefined
  return parseAttrs(html.slice(open + 5, end - 1))['href']
}

/** Index just past the ">" that ends the tag opening at `from`, honouring quoted attribute values; -1 if none. */
function tagEnd(html: string, from: number): number {
  let quote = ''
  for (let i = from; i < html.length; i++) {
    const ch = html[i]
    if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") {
      // quotes only open an attribute value right after "="
      if (/=\s*$/.test(html.slice(Math.max(from, i - 8), i))) quote = ch
    } else if (ch === '>') {
      return i + 1
    }
  }
  return -1
}

interface Token {
  kind: 'text' | 'tag'
  text?: string
  tag?: Tag
}

function tokenize(html: string, lower: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const n = html.length
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt < 0) {
      tokens.push({ kind: 'text', text: html.slice(i) })
      break
    }
    if (lt > i) tokens.push({ kind: 'text', text: html.slice(i, lt) })
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      i = end < 0 ? n : end + 3
      continue
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      // doctype, CDATA, processing instruction
      const end = html.indexOf('>', lt)
      i = end < 0 ? n : end + 1
      continue
    }
    const head = /^<(\/?)([a-zA-Z][a-zA-Z0-9:-]{0,62})/.exec(html.slice(lt, lt + 64))
    if (!head) {
      // a stray "<" is text
      tokens.push({ kind: 'text', text: '<' })
      i = lt + 1
      continue
    }
    const end = tagEnd(html, lt + head[0].length)
    if (end < 0) {
      // no tag ever ends after this point: the rest is text (also keeps the scan linear)
      tokens.push({ kind: 'text', text: html.slice(lt) })
      break
    }
    const closing = head[1] === '/'
    const inner = html.slice(lt + head[0].length, end - 1)
    const selfClosing = inner.endsWith('/')
    const tag: Tag = {
      name: (head[2] as string).toLowerCase(),
      closing,
      selfClosing,
      attrs: closing ? {} : parseAttrs(selfClosing ? inner.slice(0, -1) : inner),
    }
    tokens.push({ kind: 'tag', tag })
    i = end
    if (!tag.closing && !tag.selfClosing && RAW_TEXT_TAGS.has(tag.name)) {
      const close = findCloseTag(lower, tag.name, i)
      tokens.push({ kind: 'text', text: html.slice(i, close ? close[0] : n) })
      tokens.push({
        kind: 'tag',
        tag: { name: tag.name, closing: true, selfClosing: false, attrs: {} },
      })
      i = close ? close[1] : n
    }
  }
  return tokens
}

function isSkipped(tag: Tag): boolean {
  if (SKIP_TAGS.has(tag.name)) return true
  // never drop the whole document on a hidden or role-tagged root
  if (tag.name === 'html' || tag.name === 'body') return false
  const role = tag.attrs['role']?.toLowerCase()
  if (role && SKIP_ROLES.has(role)) return true
  if ('hidden' in tag.attrs || tag.attrs['aria-hidden'] === 'true') return true
  return /display\s*:\s*none/i.test(tag.attrs['style'] ?? '')
}

/** Narrow the token stream to <main> (or every <article>) when the page has one. */
function focusContent(tokens: Token[]): Token[] {
  const pick = (name: string, all: boolean): Token[] | null => {
    const out: Token[] = []
    let depth = 0
    let found = false
    for (const token of tokens) {
      const tag = token.tag
      if (tag && tag.name === name) {
        if (!tag.closing && !tag.selfClosing) {
          if (depth === 0 && found && !all) break
          depth++
          found = true
          if (depth === 1) {
            out.push({
              kind: 'tag',
              tag: { name: 'p', closing: false, selfClosing: false, attrs: {} },
            })
            continue
          }
        } else if (tag.closing && depth > 0) {
          depth--
          if (depth === 0) {
            out.push({
              kind: 'tag',
              tag: { name: 'p', closing: true, selfClosing: false, attrs: {} },
            })
            continue
          }
        }
      }
      if (depth > 0) out.push(token)
    }
    return found ? out : null
  }
  return pick('main', false) ?? pick('article', true) ?? tokens
}

/**
 * Convert HTML to readable text with light Markdown: `#` headings, `- ` list
 * items, `[text](url)` links, fenced `pre` blocks, `|`-joined table cells.
 */
export function htmlToText(
  html: string,
  baseUrl?: string,
  maxChars: number = EXTRACT_MAX_CHARS,
): ExtractedPage {
  const lower = asciiLower(html)
  const title = findTitle(html, lower)
  let base: URL | undefined
  try {
    base = baseUrl ? new URL(baseUrl) : undefined
  } catch {
    base = undefined
  }
  const baseHref = findBaseHref(html, lower)
  if (baseHref) {
    const resolved = safeHref(baseHref, base)
    if (resolved) base = new URL(resolved)
  }

  const all = tokenize(html, lower)
  const focused = focusContent(all)
  let rendered = renderTokens(focused, base, maxChars)
  // an empty <main> shell (filled by scripts) or a hidden wrapper: use the whole page
  if (!rendered.text && focused !== all) rendered = renderTokens(all, base, maxChars)
  return { title, text: rendered.text, capped: rendered.capped }
}

function renderTokens(
  tokens: Token[],
  base: URL | undefined,
  maxChars: number,
): { text: string; capped: boolean } {
  const out: string[] = []
  /** characters collected in `out`; rendering stops once past the cap */
  let outChars = 0
  let capped = false
  const push = (piece: string): void => {
    out.push(piece)
    outChars += piece.length
  }
  /** pending line break count requested by block elements (max 2) */
  let pendingBreaks = 0
  const breakLine = (count: number): void => {
    pendingBreaks = Math.max(pendingBreaks, count)
  }
  const emit = (text: string): void => {
    if (!text) return
    if (pendingBreaks && out.length) push('\n'.repeat(pendingBreaks))
    pendingBreaks = 0
    push(text)
  }

  const skipStack: string[] = []
  let preDepth = 0
  const listStack: Array<{ ordered: boolean; index: number }> = []
  /** list levels opened past LIST_MAX_DEPTH: rendered as the deepest level */
  let listOverflow = 0
  /** links do not nest in HTML: a new <a> ends the open one */
  let openLink: { href: string | null; start: number } | null = null
  const closeLink = (): void => {
    const link = openLink
    openLink = null
    if (!link?.href) return
    const inner = out.slice(link.start).join('').trim()
    if (inner && inner !== link.href) {
      const removed = out.splice(link.start, out.length - link.start)
      for (const piece of removed) outChars -= piece.length
      push(`[${inner}](${link.href})`)
    }
  }
  let cellIndex = 0

  for (const token of tokens) {
    if (outChars > maxChars) {
      capped = true
      break
    }
    if (token.kind === 'text') {
      if (skipStack.length) continue
      const raw = decodeEntities(token.text as string)
      if (preDepth) {
        emit(raw)
        continue
      }
      const text = collapse(raw)
      if (!text.trim()) {
        if (out.length && !pendingBreaks && !/\s$/.test(out[out.length - 1] as string)) push(' ')
        continue
      }
      const last = out[out.length - 1] ?? ''
      const tail = last[last.length - 1]
      const glued = !tail || /[\s[(]/.test(tail)
      emit(pendingBreaks || glued ? text.replace(/^ /, '') : text)
      continue
    }

    const tag = token.tag as Tag
    const name = tag.name

    if (skipStack.length) {
      const top = skipStack[skipStack.length - 1]
      if (tag.closing && name === top) skipStack.pop()
      else if (!tag.closing && !tag.selfClosing && !VOID_TAGS.has(name) && name === top)
        skipStack.push(name)
      continue
    }

    if (!tag.closing) {
      if (isSkipped(tag)) {
        if (!tag.selfClosing && !VOID_TAGS.has(name)) skipStack.push(name)
        continue
      }
      if (/^h[1-6]$/.test(name)) {
        breakLine(2)
        emit(`${'#'.repeat(Number(name[1]))} `)
      } else if (name === 'br') {
        if (preDepth) emit('\n')
        else breakLine(1)
      } else if (name === 'hr') {
        breakLine(2)
        emit('---')
        breakLine(2)
      } else if (name === 'pre') {
        breakLine(2)
        emit('```\n')
        pendingBreaks = 0
        preDepth++
      } else if (name === 'code' && !preDepth) {
        emit('`')
      } else if (name === 'ul' || name === 'ol') {
        if (listStack.length >= LIST_MAX_DEPTH) listOverflow++
        else listStack.push({ ordered: name === 'ol', index: 0 })
        breakLine(listStack.length > 1 ? 1 : 2)
      } else if (name === 'li') {
        breakLine(1)
        const list = listStack[listStack.length - 1]
        const indent = '  '.repeat(Math.max(0, listStack.length - 1))
        if (list) list.index++
        emit(`${indent}${list?.ordered ? `${list.index}.` : '-'} `)
      } else if (name === 'tr') {
        breakLine(1)
        cellIndex = 0
      } else if (name === 'td' || name === 'th') {
        if (cellIndex++ > 0) emit(' | ')
      } else if (name === 'a') {
        closeLink()
        openLink = { href: safeHref(tag.attrs['href'], base), start: out.length }
      } else if (name === 'img') {
        const alt = collapse(tag.attrs['alt'] ?? '').trim()
        if (alt) emit(`[image: ${alt}]`)
      } else if (name === 'blockquote') {
        breakLine(2)
        emit('> ')
      } else if (BLOCK_TAGS.has(name)) {
        breakLine(name === 'p' ? 2 : 1)
      }
      continue
    }

    // closing tags
    if (/^h[1-6]$/.test(name) || name === 'p' || name === 'blockquote') {
      breakLine(2)
    } else if (name === 'pre') {
      if (preDepth) {
        preDepth--
        const last = out[out.length - 1] ?? ''
        push(last.endsWith('\n') ? '```' : '\n```')
        breakLine(2)
      }
    } else if (name === 'code' && !preDepth) {
      emit('`')
    } else if (name === 'ul' || name === 'ol') {
      if (listOverflow) listOverflow--
      else listStack.pop()
      breakLine(listStack.length ? 1 : 2)
    } else if (name === 'a') {
      closeLink()
    } else if (BLOCK_TAGS.has(name)) {
      breakLine(1)
    }
  }

  const text = out
    .join('')
    .split('\n')
    .map(trimLineEnd)
    .join('\n')
    .replace(/^(#{1,6}|-|\d+\.|>) *\n/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return { text, capped }
}

/** Drop trailing spaces and tabs (a loop: `/[ \\t]+$/` backtracks quadratically). */
function trimLineEnd(line: string): string {
  let end = line.length
  while (end > 0 && (line[end - 1] === ' ' || line[end - 1] === '\t')) end--
  return end === line.length ? line : line.slice(0, end)
}
