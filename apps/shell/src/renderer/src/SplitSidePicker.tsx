import { useEffect, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useModalKeys } from '@genoffice/ui'
import type { RecentEntry } from '../../shared/home-api'
import { paneViewBounds } from '../../shared/split-geometry'
import type { Rect } from '../../shared/tab-drag-geometry'
import type { SideNewKind, SideOpenRequest } from '../../shared/split-side'
import type { TabSummary } from '../../shared/tabs-api'
import { FileBadge } from './file-badge'
import { useI18n } from './locale'
import { sidePickerModel } from './split-picker-items'
import { splitStrings, type SplitStrings } from './strings-split'
import { setAgentPanelOpen } from './agent-panel/agent-panel-store'
import { AGENT_PANEL_ENABLED } from '@genoffice/ui/features'

const KIND_EXT: Partial<Record<TabSummary['kind'], string>> = {
  docs: 'docx',
  sheets: 'xlsx',
  slides: 'pptx',
  pdf: 'pdf',
  markdown: 'md',
  html: 'html',
}

const NEW_ITEMS: { kind: SideNewKind; label: keyof SplitStrings }[] = [
  { kind: 'docx', label: 'newDocx' },
  { kind: 'xlsx', label: 'newXlsx' },
  { kind: 'pptx', label: 'newPptx' },
  { kind: 'md', label: 'newMd' },
  { kind: 'html', label: 'newHtml' },
  { kind: 'pdf', label: 'newPdf' },
]

/** how many recents to ask for: open files are filtered out before the top few are shown */
const RECENT_FETCH = 24

function dirOf(path: string): string {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return cut > 0 ? path.slice(0, cut) : path
}

/**
 * The empty right half of a split (split button in the tab strip): the left
 * document keeps its frame, and this fills the uncovered right frame with a
 * choice of what to open there — another open tab, a new document, a recent
 * file, the Open dialog, or the agent panel. Files dropped here open on this
 * side (the preload drop bridge sends them; the main process sees the empty
 * side and routes them here). `frame` is the right frame in window pixels;
 * `tabDrop` is set while a torn-off tab hovers this half, to be dropped here.
 */
export function SplitSidePicker({ frame, tabDrop = false }: { frame: Rect; tabDrop?: boolean }) {
  const { lang } = useI18n()
  const s = splitStrings(lang)
  const [tabs, setTabs] = useState<TabSummary[]>([])
  const [recents, setRecents] = useState<RecentEntry[]>([])
  const [fileDropping, setDropping] = useState(false)
  // files hovering, or a torn-off tab over this half (the main process says so)
  const dropping = fileDropping || tabDrop
  const close = () => void window.aiOfficeTabs.closeEmptySide()
  const { ref, onKeyDown } = useModalKeys(close)

  // start on the first choice rather than the close button useModalKeys would pick
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('.split-side-item')?.focus()
  }, [ref])

  useEffect(() => {
    void window.aiOfficeTabs.list().then(setTabs)
    return window.aiOfficeTabs.onChanged(setTabs)
  }, [])

  useEffect(() => {
    let alive = true
    void window.aiOffice
      .recents({ limit: RECENT_FETCH })
      .then((page) => {
        if (alive) setRecents(page.entries)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  // highlight while files hover; the drop itself belongs to the preload bridge
  useEffect(() => {
    const root = ref.current
    if (!root) return
    let depth = 0
    const hasFiles = (ev: DragEvent) => ev.dataTransfer?.types.includes('Files') ?? false
    const onEnter = (ev: DragEvent) => {
      if (!hasFiles(ev)) return
      depth += 1
      setDropping(true)
    }
    const onLeave = (ev: DragEvent) => {
      if (!hasFiles(ev)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDropping(false)
    }
    const onEnd = () => {
      depth = 0
      setDropping(false)
    }
    root.addEventListener('dragenter', onEnter)
    root.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onEnd)
    window.addEventListener('blur', onEnd)
    return () => {
      root.removeEventListener('dragenter', onEnter)
      root.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onEnd)
      window.removeEventListener('blur', onEnd)
    }
  }, [ref])

  const leftId = tabs.find((tab) => tab.active)?.id
  const model = sidePickerModel(tabs, leftId, recents)
  const open = (request: SideOpenRequest) => void window.aiOfficeTabs.openBeside(request)

  // menu-like arrow keys between the picker's items; Tab, Esc and the trap come from useModalKeys
  const onKeys = (event: ReactKeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = [...(ref.current?.querySelectorAll<HTMLElement>('.split-side-item') ?? [])]
      const at = items.indexOf(document.activeElement as HTMLElement)
      if (items.length > 0) {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        const next = at < 0 ? 0 : (at + step + items.length) % items.length
        items[next]!.focus()
      }
      return
    }
    onKeyDown(event)
  }

  const bounds = paneViewBounds(frame)
  return (
    <div
      ref={ref}
      className={`split-side ${dropping ? 'dropping' : ''}`}
      style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }}
      role="dialog"
      aria-label={s.pickerTitle}
      onKeyDown={onKeys}
    >
      <div
        className="split-side-inner"
        style={{
          width: `calc(${bounds.width}px / var(--ui-scale))`,
          height: `calc(${bounds.height}px / var(--ui-scale))`,
        }}
      >
        <header className="split-side-head">
          <div>
            <h2 className="split-side-title">{s.pickerTitle}</h2>
            <p className="split-side-hint">{s.pickerHint}</p>
          </div>
          <button
            type="button"
            className="split-side-close"
            title={s.close}
            aria-label={s.close}
            onClick={close}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        {model.openTabs.length > 0 && (
          <section className="split-side-section" aria-label={s.openTabs}>
            <h3 className="split-side-label">{s.openTabs}</h3>
            <ul className="split-side-list">
              {model.openTabs.map((tab) => (
                <li key={tab.id}>
                  <button
                    type="button"
                    className="split-side-item"
                    title={tab.filePath ?? tab.title}
                    onClick={() => open({ type: 'tab', id: tab.id })}
                  >
                    <FileBadge ext={KIND_EXT[tab.kind] ?? ''} size={20} />
                    <span className="split-side-name">{tab.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="split-side-section" aria-label={s.newSection}>
          <h3 className="split-side-label">{s.newSection}</h3>
          <div className="split-side-grid">
            {NEW_ITEMS.map((item) => (
              <button
                key={item.kind}
                type="button"
                className="split-side-item split-side-new"
                onClick={() => open({ type: 'new', kind: item.kind })}
              >
                <FileBadge ext={item.kind} size={20} />
                <span className="split-side-name">{s[item.label]}</span>
              </button>
            ))}
          </div>
        </section>

        {model.recents.length > 0 && (
          <section className="split-side-section" aria-label={s.recent}>
            <h3 className="split-side-label">{s.recent}</h3>
            <ul className="split-side-list">
              {model.recents.map((entry) => (
                <li key={entry.path}>
                  <button
                    type="button"
                    className="split-side-item"
                    title={entry.path}
                    onClick={() => open({ type: 'path', path: entry.path })}
                  >
                    <FileBadge ext={entry.ext} size={20} />
                    <span className="split-side-name">{entry.name}</span>
                    <span className="split-side-dir">{dirOf(entry.path)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="split-side-actions">
          <button
            type="button"
            className="split-side-item split-side-action"
            onClick={() => open({ type: 'dialog' })}
          >
            {s.openFile}
          </button>
          {AGENT_PANEL_ENABLED && window.aiOfficeAgent && (
            <button
              type="button"
              className="split-side-item split-side-action"
              onClick={() => setAgentPanelOpen(true)}
            >
              {s.askAgent}
            </button>
          )}
        </div>

        <div className="split-side-drop" aria-live="polite">
          {dropping ? s.dropNow : s.dropHint}
        </div>
      </div>
    </div>
  )
}
