import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { ensureKatex, renderMermaid, type Katex } from './loaders'
import type { RichMarkdownStrings } from './strings'
import './rich-markdown.css'

/**
 * The blocks a chat answer gets in rich mode (Markdown's `rich` prop): TeX
 * through KaTeX, Mermaid diagrams, and code blocks with a copy button.
 *
 * The streaming behaviour is adapted from DeepSeek chat-demo (MIT,
 * https://github.com/deepseek-ai/chat-demo, src/components/markdown/MathFormula.tsx
 * and MermaidDiagram.tsx at commit cdf9617): while an answer streams, a
 * formula or diagram that does not parse yet keeps its last good rendering
 * instead of flashing an error, and a diagram is redrawn once the text has
 * paused for 150 ms. See tools/notices/deepseek-chat-demo.txt.
 */

/** whether the UI is in its dark theme (data-theme, or the system setting under "system") */
export function isDarkTheme(): boolean {
  if (typeof document === 'undefined') return false
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr === 'dark') return true
  if (attr === 'light') return false
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

function useDarkTheme(): boolean {
  const [dark, setDark] = useState(isDarkTheme)
  useEffect(() => {
    const update = (): void => setDark(isDarkTheme())
    const observer =
      typeof MutationObserver === 'function' ? new MutationObserver(update) : undefined
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : undefined
    media?.addEventListener?.('change', update)
    return () => {
      observer?.disconnect()
      media?.removeEventListener?.('change', update)
    }
  }, [])
  return dark
}

function useKatex(): Katex | null {
  const first = useRef(ensureKatex())
  const [katex, setKatex] = useState<Katex | null>(
    first.current instanceof Promise ? null : first.current,
  )
  useEffect(() => {
    if (first.current instanceof Promise) first.current.then(setKatex, () => undefined)
  }, [])
  return katex
}

/** TeX as KaTeX HTML; a formula that does not parse keeps its last good HTML, else shows its source */
export const MathTex = memo(function MathTex({
  tex,
  display,
}: {
  tex: string
  display: boolean
}): React.JSX.Element {
  const katex = useKatex()
  const lastGood = useRef<string | null>(null)
  const html = useMemo(() => {
    if (!katex) return null
    try {
      const out = katex.renderToString(tex, {
        displayMode: display,
        throwOnError: true,
        strict: false,
        // \href, \url and \includegraphics stay off: an answer is untrusted text
        trust: false,
      })
      lastGood.current = out
      return out
    } catch {
      return lastGood.current
    }
  }, [katex, tex, display])
  if (html === null) {
    return display ? (
      <pre className="ai-md-pre ai-md-math-src">
        <code>{tex}</code>
      </pre>
    ) : (
      <code className="ai-md-math-src">{tex}</code>
    )
  }
  return display ? (
    <div className="ai-md-math" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="ai-md-math-inline" dangerouslySetInnerHTML={{ __html: html }} />
  )
})

/** a fenced code block with its language and a copy button */
export function CodeBlock({
  code,
  lang,
  labels,
}: {
  code: string
  lang?: string | undefined
  labels: RichMarkdownStrings
}): React.JSX.Element {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied('done')
    } catch {
      setCopied('failed')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied('idle'), 1600)
  }
  const label =
    copied === 'done' ? labels.copied : copied === 'failed' ? labels.copyFailed : labels.copyCode
  return (
    <div className="ai-md-code">
      <div className="ai-md-code-bar">
        <span className="ai-md-code-lang">{lang ?? ''}</span>
        <button type="button" className="ai-md-code-copy" onClick={() => void copy()}>
          {label}
        </button>
      </div>
      <pre className="ai-md-pre">
        <code>{code}</code>
      </pre>
    </div>
  )
}

/** the pause in a streaming diagram's text that triggers a redraw */
const DIAGRAM_REDRAW_MS = 150

/**
 * A Mermaid diagram. While the answer streams it redraws the latest text once
 * it has paused for DIAGRAM_REDRAW_MS and keeps the last diagram that drew; once the
 * answer is done a diagram that still fails shows its source instead.
 */
export const MermaidDiagram = memo(function MermaidDiagram({
  code,
  streaming,
  labels,
}: {
  code: string
  streaming: boolean
  labels: RichMarkdownStrings
}): React.JSX.Element {
  const dark = useDarkTheme()
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(
      () => {
        renderMermaid(code, dark, () => cancelled).then(
          (out) => {
            if (cancelled || out === null) return
            setSvg(out)
            setFailed(false)
          },
          () => {
            if (!cancelled && !streaming) setFailed(true)
          },
        )
      },
      streaming ? DIAGRAM_REDRAW_MS : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [code, dark, streaming])
  if (failed) {
    return (
      <div className="ai-md-diagram-failed">
        <p className="ai-md-diagram-status" role="status">
          {labels.diagramFailed}
        </p>
        <CodeBlock code={code} lang="mermaid" labels={labels} />
      </div>
    )
  }
  if (!svg) {
    return (
      <p className="ai-md-diagram-status" role="status">
        {labels.diagramLoading}
      </p>
    )
  }
  return <div className="ai-md-diagram" dangerouslySetInnerHTML={{ __html: svg }} />
})
