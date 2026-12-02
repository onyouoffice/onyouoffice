import { Fragment, type ReactNode } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  closeDisplayMath,
  INLINE_MATH_SOURCE,
  inlineMathTex,
  openDisplayMath,
  type MathFence,
} from './rich-markdown/math'
import type { RichMarkdownKit } from './rich-markdown/kit'

/**
 * Minimal dependency-free markdown for chat bubbles: paragraphs, ul/ol,
 * headings, pipe tables, fenced code, **bold**, *italic*, `inline code`.
 * Tolerates partial (streaming) input — anything unrecognized renders as
 * plain text.
 *
 * Markdown links stay literal text unless the host passes a nav (single `nav`
 * prop or a `navs` list) whose scheme the href carries — then they become
 * in-app navigation links. External URLs never turn into clickable links here.
 *
 * `rich` (opt-in, Home's chat: pass RICH_MARKDOWN from `@genoffice/ui/rich-markdown`)
 * adds TeX math through KaTeX, Mermaid diagrams from ```mermaid fences and a
 * copy button on code blocks. KaTeX and Mermaid load on first use, and only a
 * host that passes the kit bundles them. Without `rich` the output is exactly
 * the plain renderer's.
 */

export interface MarkdownNav {
  /** href prefix that renders as an in-app navigation link (e.g. 'docnav://') */
  scheme: string
  onNavigate: (href: string) => void
}

export interface MarkdownImage {
  /** Resolve an image href from `![alt](href)`; return undefined to skip the image */
  resolve?: (href: string) => string | undefined
}

/** first nav whose scheme prefixes href; undefined keeps the link dead text */
function matchNav(navs: readonly MarkdownNav[], href: string): MarkdownNav | undefined {
  return navs.find((n) => href.startsWith(n.scheme))
}

// Hrefs may carry one level of balanced parens (sheet names like `Data (2)`
// arrive as sheetnav://Data%20(2)!B2), so the href cannot simply stop at ')'.
const HREF = /(?:[^\s()]|\([^\s()]*\))+/.source
const INLINE_RE = new RegExp(
  `(\`[^\`\\n]+\`|\\*\\*[^*\\n]+?\\*\\*|\\*[^*\\n]+?\\*|!\\[[^\\]\\n]*\\]\\(${HREF}\\)|\\[[^\\]\\n]+\\]\\(${HREF}\\))`,
  'g',
)
/** the same tokens plus inline math, for rich answers */
const INLINE_RICH_RE = new RegExp(`(${INLINE_MATH_SOURCE}|${INLINE_RE.source.slice(1)}`, 'g')
const LINK_RE = new RegExp(`^\\[([^\\]]+)\\]\\((${HREF})\\)$`)
const IMG_RE = new RegExp(`^!\\[([^\\]]*)\\]\\((${HREF})\\)$`)
/** a whole line that is nothing but an image, the manual's figure syntax */
const IMG_LINE_RE = new RegExp(`^\\s*!\\[([^\\]]*)\\]\\((${HREF})\\)$`)

function renderInline(
  text: string,
  navs: readonly MarkdownNav[],
  images?: MarkdownImage,
  rich?: RichMarkdownKit,
): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let key = 0
  for (const m of text.matchAll(rich ? INLINE_RICH_RE : INLINE_RE)) {
    const i = m.index ?? 0
    if (i > last) out.push(text.slice(last, i))
    const tok = m[0] ?? ''
    const tex =
      rich && (tok.startsWith('$') || tok.startsWith('\\(')) ? inlineMathTex(tok) : undefined
    if (tex !== undefined && rich) out.push(<rich.MathTex key={key++} tex={tex} display={false} />)
    else if (tok.startsWith('`')) out.push(<code key={key++}>{tok.slice(1, -1)}</code>)
    else if (tok.startsWith('**'))
      // emphasis wraps inline content, so a cite link inside it still navigates
      out.push(<strong key={key++}>{renderInline(tok.slice(2, -2), navs, images, rich)}</strong>)
    else if (tok.startsWith('![')) {
      // An image sharing a line with prose, a list step or a table cell — not
      // just a line of its own. parseBlocks only ever made a *whole* line an
      // image block, so anything with text around it reached this pass, and
      // this pass had no image case and printed the source. Without a resolver
      // — every chat panel passes none — the literal stands, which is exactly
      // what those panels rendered before.
      const img = IMG_RE.exec(tok)
      const src = img ? images?.resolve?.(img[2] ?? '') : undefined
      if (img && src) {
        out.push(
          <img key={key++} className="ai-md-img" src={src} alt={img[1] ?? ''} loading="lazy" />,
        )
      } else out.push(tok)
    } else if (tok.startsWith('[')) {
      const link = LINK_RE.exec(tok)
      const href = link?.[2] ?? ''
      const hit = link ? matchNav(navs, href) : undefined
      if (link && hit) {
        out.push(
          <a
            key={key++}
            className="ai-md-nav"
            href={href}
            onClick={(e) => {
              e.preventDefault()
              hit.onNavigate(href)
            }}
          >
            {link[1]}
          </a>,
        )
      } else {
        out.push(tok) // non-nav links keep today's literal rendering
      }
    } else out.push(<em key={key++}>{renderInline(tok.slice(1, -1), navs, images, rich)}</em>)
    last = i + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

type CellAlign = 'left' | 'center' | 'right' | undefined

type MdBlock =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'h'; text: string; level: number }
  | { kind: 'table'; align: CellAlign[]; head: string[]; rows: string[][] }
  | { kind: 'code'; lines: string[]; lang?: string }
  | { kind: 'math'; lines: string[]; close: MathFence; src: string[] }
  | { kind: 'img'; alt: string; href: string }

const FENCE_RE = /^\s*(`{3,}|~{3,})/
/** the info string after an opening fence: its first word is the language */
const FENCE_INFO_RE = /^\s*(?:`{3,}|~{3,})\s*([\w+#.-]+)?/
const DELIM_CELL_RE = /^\s*:?-+:?\s*$/

/** Splits a table row on pipes that are neither escaped nor inside inline code. */
function splitCells(line: string): string[] {
  const cells: string[] = []
  let cur = ''
  let inCode = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '\\' && line[i + 1] === '|') {
      cur += '|'
      i++
    } else if (ch === '`') {
      inCode = !inCode
      cur += ch
    } else if (ch === '|' && !inCode) {
      cells.push(cur)
      cur = ''
    } else cur += ch
  }
  cells.push(cur)
  if (cells.length && !cells[0]?.trim()) cells.shift()
  if (cells.length && !cells[cells.length - 1]?.trim()) cells.pop()
  return cells.map((c) => c.trim())
}

function parseDelimiterRow(line: string): CellAlign[] | null {
  if (!line.includes('-')) return null
  const cells = splitCells(line)
  if (!cells.length || !cells.every((c) => DELIM_CELL_RE.test(c))) return null
  return cells.map((c) => {
    const l = c.startsWith(':')
    const r = c.endsWith(':')
    if (l && r) return 'center'
    if (r) return 'right'
    if (l) return 'left'
    return undefined
  })
}

function parseBlocks(text: string, rich = false): MdBlock[] {
  const blocks: MdBlock[] = []
  let cur: MdBlock | null = null
  const flush = (): void => {
    if (cur) {
      blocks.push(cur)
      cur = null
    }
  }
  const lines = text.split('\n')
  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx] ?? ''
    const line = raw.trimEnd()
    if (cur?.kind === 'code') {
      if (FENCE_RE.test(line)) flush()
      else cur.lines.push(raw)
      continue
    }
    if (cur?.kind === 'math') {
      cur.src.push(line)
      const tail = closeDisplayMath(line, cur.close)
      if (tail === null) cur.lines.push(raw)
      else {
        if (tail.trim()) cur.lines.push(tail)
        flush()
      }
      continue
    }
    if (!line.trim()) {
      flush()
      continue
    }
    // Standalone image line: ![alt](href) — the manual's figure syntax, and a
    // thing an AI reply can contain on its own. It is a *block* only when the
    // host can resolve it; see the render side, which falls back to the literal
    // text rather than dropping the line.
    const img = IMG_LINE_RE.exec(line)
    if (img) {
      flush()
      blocks.push({ kind: 'img', alt: img[1] ?? '', href: img[2] ?? '' })
      continue
    }
    if (FENCE_RE.test(line)) {
      flush()
      const lang = rich ? FENCE_INFO_RE.exec(line)?.[1]?.toLowerCase() : undefined
      cur = { kind: 'code', lines: [], ...(lang ? { lang } : {}) }
      continue
    }
    if (rich) {
      const math = openDisplayMath(line)
      if (math) {
        flush()
        const block: MdBlock = {
          kind: 'math',
          lines: math.tex ? [math.tex] : [],
          close: math.close,
          src: [line],
        }
        if (math.closed) blocks.push(block)
        else cur = block
        continue
      }
    }
    if (cur?.kind === 'table') {
      if (line.includes('|')) {
        const width = cur.head.length
        const cells = splitCells(line).slice(0, width)
        while (cells.length < width) cells.push('')
        cur.rows.push(cells)
        continue
      }
      flush()
    }
    if (line.includes('|')) {
      const align = parseDelimiterRow(lines[idx + 1] ?? '')
      if (align) {
        const head = splitCells(line)
        if (head.length === align.length) {
          flush()
          cur = { kind: 'table', align, head, rows: [] }
          idx++
          continue
        }
      }
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) {
      flush()
      blocks.push({ kind: 'h', text: h[2] ?? '', level: (h[1] ?? '#').length })
      continue
    }
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line)
    if (ul) {
      if (cur?.kind !== 'ul') {
        flush()
        cur = { kind: 'ul', items: [] }
      }
      cur.items.push(ul[1] ?? '')
      continue
    }
    const ol = /^\s*\d+[.、)]\s+(.*)$/.exec(line)
    if (ol) {
      if (cur?.kind !== 'ol') {
        flush()
        cur = { kind: 'ol', items: [] }
      }
      cur.items.push(ol[1] ?? '')
      continue
    }
    if (cur?.kind !== 'p') {
      flush()
      cur = { kind: 'p', lines: [] }
    }
    cur.lines.push(line)
  }
  // A "$$" that never closed was not math after all (or is still streaming):
  // show the lines as written rather than swallow the rest of the answer.
  const unclosed = cur as MdBlock | null
  if (unclosed?.kind === 'math') cur = { kind: 'p', lines: unclosed.src }
  flush()
  return blocks
}

export function Markdown({
  text,
  nav,
  navs,
  images,
  rich,
  streaming = false,
  lang = 'en',
}: {
  text: string
  nav?: MarkdownNav
  navs?: readonly MarkdownNav[]
  images?: MarkdownImage
  /** math, diagrams and code copy (see the header); off everywhere but Home's chat */
  rich?: RichMarkdownKit
  /** the answer is still arriving: diagrams keep their last good drawing */
  streaming?: boolean
  /** the UI language, for the rich blocks' labels */
  lang?: Lang
}): React.JSX.Element {
  const labels = rich?.strings(lang)
  // the legacy single nav rides along with the newer list; first scheme
  // match wins, and hosts never pass overlapping schemes anyway
  const navList: readonly MarkdownNav[] = nav ? [nav, ...(navs ?? [])] : (navs ?? [])
  const blocks = parseBlocks(text, !!rich)
  const lastIndex = blocks.length - 1
  return (
    <div className="ai-md">
      {blocks.map((b, i) => {
        if (b.kind === 'h') {
          // level class lets hosts scale heading sizes (chat keeps them equal;
          // the manual styles h2/h3 distinctly)
          return (
            <p key={i} className={`ai-md-h ai-md-h${b.level}`}>
              {renderInline(b.text, navList, images, rich)}
            </p>
          )
        }
        if (b.kind === 'img') {
          const src = images?.resolve?.(b.href)
          // No resolver, or one that misses: render the line as written. Six of
          // the AI panels pass no resolver at all, and swallowing a line
          // because a host cannot draw it loses whatever the model actually
          // said there.
          if (!src) return <p key={i}>{`![${b.alt}](${b.href})`}</p>
          return <img key={i} className="ai-md-img" src={src} alt={b.alt} loading="lazy" />
        }
        if (b.kind === 'ul' || b.kind === 'ol') {
          const items = b.items.map((it, j) => (
            <li key={j}>{renderInline(it, navList, images, rich)}</li>
          ))
          return b.kind === 'ul' ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>
        }
        if (b.kind === 'math') {
          if (!rich) return null
          return <rich.MathTex key={i} tex={b.lines.join('\n')} display />
        }
        if (b.kind === 'code' && rich && labels) {
          const code = b.lines.join('\n')
          // a diagram still being written keeps drawing; a closed fence is final
          if (b.lang === 'mermaid') {
            const open = streaming && i === lastIndex
            return <rich.MermaidDiagram key={i} code={code} streaming={open} labels={labels} />
          }
          return <rich.CodeBlock key={i} code={code} lang={b.lang} labels={labels} />
        }
        if (b.kind === 'code') {
          return (
            <pre key={i} className="ai-md-pre">
              <code>{b.lines.join('\n')}</code>
            </pre>
          )
        }
        if (b.kind === 'table') {
          const cellStyle = (j: number): React.CSSProperties | undefined =>
            b.align[j] ? { textAlign: b.align[j] } : undefined
          return (
            <div key={i} className="ai-md-table-wrap">
              <table className="ai-md-table">
                <thead>
                  <tr>
                    {b.head.map((c, j) => (
                      <th key={j} style={cellStyle(j)}>
                        {renderInline(c, navList, images, rich)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((c, j) => (
                        <td key={j} style={cellStyle(j)}>
                          {renderInline(c, navList, images, rich)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        return (
          <p key={i}>
            {b.lines.map((ln, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {renderInline(ln, navList, images, rich)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
