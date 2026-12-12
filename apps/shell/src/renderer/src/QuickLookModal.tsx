import { useEffect, useRef, useState } from 'react'
import { htmlLang, type Lang } from '@genoffice/i18n'
import { FileBadge } from './file-badge'
import { parentFolder } from './QuickSwitcher'
import './quick-look.css'

/** the file Quick Look shows */
export interface QuickLookEntry {
  path: string
  name: string
  ext: string
  /** last-modified time, ms since epoch */
  mtimeMs?: number
  /** size in bytes */
  size?: number
  /** text already at hand (e.g. a search excerpt), shown until or instead of a preview */
  snippet?: string
}

export interface QuickLookModalProps {
  entry: QuickLookEntry | null
  onClose: () => void
  onOpenInEditor: (path: string) => void
  /** step to the previous (-1) or next (1) file in the list behind the modal */
  onStep?: (delta: -1 | 1) => void
  /** plain-text preview of the file; null when there is none (binary, too large) */
  loadPreview?: (path: string) => Promise<string | null>
  lang: Lang
}

/** longest preview text rendered, in characters */
export const QUICK_LOOK_PREVIEW_MAX = 20_000

const EDITABLE =
  'input, textarea, select, button, a, [contenteditable]:not([contenteditable="false"])'

/**
 * True when a keydown should open Quick Look: a bare Space (no modifier) that
 * is not aimed at a form control, link or editable text, and no dialog is
 * already open.
 */
export function shouldTriggerQuickLook(e: {
  key: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  target: EventTarget | null
}): boolean {
  if (e.key !== ' ' && e.key !== 'Spacebar') return false
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false
  const t = e.target
  if (typeof Element !== 'undefined' && t instanceof Element) {
    if (t.closest(EDITABLE)) return false
    if (t instanceof HTMLElement && t.isContentEditable) return false
  }
  if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) return false
  return true
}

const STRINGS = {
  en: {
    label: 'Quick Look',
    kind: 'Kind',
    size: 'Size',
    modified: 'Modified',
    location: 'Location',
    loading: 'Loading preview…',
    noPreview: 'No text preview for this file.',
    open: 'Open in editor',
    close: 'Close',
    prev: 'Previous file',
    next: 'Next file',
    truncated: 'Preview shortened.',
    unknown: '—',
  },
  ko: {
    label: '훑어보기',
    kind: '종류',
    size: '크기',
    modified: '수정일',
    location: '위치',
    loading: '미리보기 불러오는 중…',
    noPreview: '이 파일은 텍스트 미리보기가 없습니다.',
    open: '편집기에서 열기',
    close: '닫기',
    prev: '이전 파일',
    next: '다음 파일',
    truncated: '미리보기 일부만 표시합니다.',
    unknown: '—',
  },
} as const

export type QuickLookStrings = { [K in keyof (typeof STRINGS)['en']]: string }

/** UI strings for `lang`, falling back to English */
export function quickLookStrings(lang: Lang): QuickLookStrings {
  return lang === 'ko' ? STRINGS.ko : STRINGS.en
}

const KINDS: Record<string, { en: string; ko: string }> = {
  docx: { en: 'Document', ko: '문서' },
  odt: { en: 'Document', ko: '문서' },
  hwp: { en: 'Document', ko: '문서' },
  hwpx: { en: 'Document', ko: '문서' },
  xlsx: { en: 'Spreadsheet', ko: '스프레드시트' },
  xlsm: { en: 'Spreadsheet', ko: '스프레드시트' },
  ods: { en: 'Spreadsheet', ko: '스프레드시트' },
  csv: { en: 'Spreadsheet', ko: '스프레드시트' },
  pptx: { en: 'Presentation', ko: '프레젠테이션' },
  odp: { en: 'Presentation', ko: '프레젠테이션' },
  pdf: { en: 'PDF', ko: 'PDF' },
  md: { en: 'Markdown', ko: '마크다운' },
  markdown: { en: 'Markdown', ko: '마크다운' },
  html: { en: 'Web page', ko: '웹 페이지' },
  htm: { en: 'Web page', ko: '웹 페이지' },
  txt: { en: 'Plain text', ko: '텍스트' },
}

/** the file-type pill text, e.g. "Spreadsheet · XLSX" */
export function quickLookKind(ext: string, lang: Lang): string {
  const e = ext.toLowerCase()
  const tag = e ? e.toUpperCase() : '?'
  const kind = KINDS[e]
  if (!kind) return tag
  const name = lang === 'ko' ? kind.ko : kind.en
  return name === tag ? tag : `${name} · ${tag}`
}

/** a byte count as "0 B", "512 B", "1.5 KB", "12 MB", "1.2 GB"; '' when unknown */
export function formatFileSize(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = bytes / 1024
  let u = 0
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024
    u++
  }
  const text = v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v))
  return `${text} ${units[u]}`
}

/** a modified time in the UI language; '' when unknown */
export function formatModified(mtimeMs: number | undefined, lang: Lang): string {
  if (mtimeMs === undefined || !Number.isFinite(mtimeMs) || mtimeMs <= 0) return ''
  try {
    return new Date(mtimeMs).toLocaleString(htmlLang(lang), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return new Date(mtimeMs).toISOString()
  }
}

type Preview =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'text'; text: string; truncated: boolean }
  | { state: 'none' }

function asText(text: string): Preview {
  return text.length > QUICK_LOOK_PREVIEW_MAX
    ? { state: 'text', text: text.slice(0, QUICK_LOOK_PREVIEW_MAX), truncated: true }
    : { state: 'text', text, truncated: false }
}

export function QuickLookModal(props: QuickLookModalProps) {
  if (!props.entry) return null
  return <QuickLookDialog {...props} entry={props.entry} />
}

function QuickLookDialog({
  entry,
  onClose,
  onOpenInEditor,
  onStep,
  loadPreview,
  lang,
}: QuickLookModalProps & { entry: QuickLookEntry }) {
  const s = quickLookStrings(lang)
  const cardRef = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<Preview>({ state: 'idle' })

  // latest callbacks for the window listener without re-binding it each render
  const latest = useRef({ entry, onClose, onOpenInEditor, onStep })
  latest.current = { entry, onClose, onOpenInEditor, onStep }

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cardRef.current?.focus()
    return () => opener?.focus()
  }, [])

  useEffect(() => {
    const snippet = entry.snippet?.trim() ? entry.snippet : null
    if (!loadPreview) {
      setPreview(snippet ? asText(snippet) : { state: 'none' })
      return
    }
    let stale = false
    setPreview(snippet ? asText(snippet) : { state: 'loading' })
    loadPreview(entry.path)
      .then((text) => {
        if (stale) return
        if (text && text.trim()) setPreview(asText(text))
        else setPreview(snippet ? asText(snippet) : { state: 'none' })
      })
      .catch(() => {
        if (!stale) setPreview(snippet ? asText(snippet) : { state: 'none' })
      })
    return () => {
      stale = true
    }
  }, [entry.path, entry.snippet, loadPreview])

  // capture phase: the keys belong to Quick Look while it is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { entry: cur, onClose: close, onOpenInEditor: open, onStep: step } = latest.current
      if (e.isComposing) return
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault()
        e.stopPropagation()
        close()
      } else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        e.stopPropagation()
        close()
        open(cur.path)
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && step) {
        e.preventDefault()
        e.stopPropagation()
        step(e.key === 'ArrowDown' ? 1 : -1)
      } else if (e.key === 'Tab') {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const size = formatFileSize(entry.size)
  const modified = formatModified(entry.mtimeMs, lang)
  const folder = parentFolder(entry.path)

  return (
    <div className="ql-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={cardRef}
        className="ql-card"
        role="dialog"
        aria-modal="true"
        aria-label={`${s.label}: ${entry.name}`}
        data-testid="quick-look-modal"
        tabIndex={-1}
      >
        <header className="ql-head">
          <span className="ql-badge">
            <FileBadge ext={entry.ext.toLowerCase()} size={36} />
          </span>
          <div className="ql-title">
            <h2 className="ql-name" title={entry.name}>
              {entry.name}
            </h2>
            <div className="ql-meta-line">
              <span className="ql-pill" data-testid="quick-look-kind">
                {quickLookKind(entry.ext, lang)}
              </span>
              {size && <span className="ql-dim">{size}</span>}
            </div>
          </div>
          {onStep && (
            <div className="ql-step">
              <button
                type="button"
                className="ql-icon-btn"
                aria-label={s.prev}
                title={`${s.prev} (↑)`}
                onClick={() => onStep(-1)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M3 9l4-4 4 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className="ql-icon-btn"
                aria-label={s.next}
                title={`${s.next} (↓)`}
                onClick={() => onStep(1)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M3 5l4 4 4-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          )}
          <button
            type="button"
            className="ql-icon-btn"
            aria-label={s.close}
            title={`${s.close} (Esc)`}
            onClick={onClose}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M2 2l8 8M10 2l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="ql-body" data-testid="quick-look-preview" data-state={preview.state}>
          {preview.state === 'text' ? (
            <>
              <pre className="ql-text">{preview.text}</pre>
              {preview.truncated && <div className="ql-note">{s.truncated}</div>}
            </>
          ) : preview.state === 'loading' ? (
            <div className="ql-placeholder" role="status">
              {s.loading}
            </div>
          ) : (
            <div className="ql-placeholder">
              <FileBadge ext={entry.ext.toLowerCase()} size={64} />
              <span>{s.noPreview}</span>
            </div>
          )}
        </div>

        <dl className="ql-facts">
          <div>
            <dt>{s.kind}</dt>
            <dd>{quickLookKind(entry.ext, lang)}</dd>
          </div>
          <div>
            <dt>{s.size}</dt>
            <dd>{size || s.unknown}</dd>
          </div>
          <div>
            <dt>{s.modified}</dt>
            <dd>{modified || s.unknown}</dd>
          </div>
          <div className="ql-fact-wide">
            <dt>{s.location}</dt>
            <dd title={entry.path}>{folder || s.unknown}</dd>
          </div>
        </dl>

        <footer className="ql-foot">
          <span className="ql-keys" aria-hidden="true">
            {onStep && (
              <span>
                <kbd className="ql-kbd">↑</kbd>
                <kbd className="ql-kbd">↓</kbd>
              </span>
            )}
            <span>
              <kbd className="ql-kbd">Space</kbd> {s.close}
            </span>
          </span>
          <button
            type="button"
            className="ql-primary"
            data-testid="quick-look-open"
            onClick={() => {
              onClose()
              onOpenInEditor(entry.path)
            }}
          >
            {s.open}
            <kbd className="ql-kbd ql-kbd-on-primary">↵</kbd>
          </button>
        </footer>
      </div>
    </div>
  )
}
