import React, { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  createProjectSkill,
  type ProjectContextSnapshot,
  type ProjectFileEntry,
  type ProjectReadPage,
  type ProjectSearchHit,
  type ProjectSkill,
} from '@genoffice/agent-core'
import { PROJECTS_LABELS } from './strings-projects'
import { useDismissablePopover } from './popover-dismiss'
import './ai-skills.css'
import './ai-project.css'

/**
 * Projects, renderer side: the `window.onyouProjects` bridge (exposed by
 * @genoffice/electron-utils/onyou-projects-bridge in each preload), one
 * shared store per renderer, the composer chip and the agent skill wiring.
 * An AI panel needs two lines: `createBridgedProjectSkill()` in its skill
 * list and `<AiProjectChip lang={lang} />` in the composer footer. Every rule
 * (consent, excludes, confinement, the memory approval) is enforced in the
 * shell main; nothing here can widen it.
 */

export interface OnyouProjectSummary {
  id: string
  name: string
  path: string
  /** the folder exists and is a folder right now */
  available: boolean
  consented: boolean
}

export interface OnyouProjectMemory {
  text: string
  notes: string[]
  /** characters of memory sent to a chat (the newest notes are kept) */
  limit: number
}

export interface OnyouProjectFileSummary {
  total: number
  byKind: Record<'documents' | 'spreadsheets' | 'presentations' | 'pdf' | 'other', number>
  truncated: boolean
  excluded: Array<{
    rel: string
    isDir: boolean
    reason: 'hidden' | 'dependency' | 'secret' | 'link'
  }>
  excludedMore: number
  hiddenFiles: number
}

export interface OnyouProjectsBridge {
  list(): Promise<{ projects: OnyouProjectSummary[]; activeId: string | null }>
  setActive(id: string | null): Promise<string | null>
  /** folder picker + consent dialog in main; the new id, or null when cancelled */
  add(): Promise<string | null>
  /** home screen only (the bridge's `manage` option) */
  remove?(id: string): Promise<boolean>
  context(id: string): Promise<ProjectContextSnapshot>
  files(
    id: string,
    query: string,
    limit: number,
  ): Promise<{ files: ProjectFileEntry[]; truncated: boolean }>
  search(id: string, q: string, limit: number): Promise<ProjectSearchHit[]>
  read(id: string, path: string, offset: number): Promise<ProjectReadPage>
  appendMemory(id: string, text: string): Promise<{ applied: boolean; reason?: string }>
  /** home screen only */
  instructions?(id: string): Promise<{ source: string | null; text: string }>
  /** home screen only */
  saveInstructions?(id: string, text: string): Promise<{ source: string }>
  /** home screen only: turn a folder from the folder list on (consent in main); its id, or null */
  enable?(path: string): Promise<string | null>
  /** home screen only: the folder's memory notes */
  memory?(id: string): Promise<OnyouProjectMemory>
  /** home screen only: replace the whole memory file; refused when it no longer equals `expected` */
  saveMemory?(id: string, text: string, expected?: string): Promise<OnyouProjectMemory>
  /** home screen only: what chats can read in the folder, and what they never read */
  fileSummary?(id: string): Promise<OnyouProjectFileSummary>
  onChanged(handler: () => void): () => void
}

declare global {
  interface Window {
    onyouProjects?: OnyouProjectsBridge
  }
}

export function projectsBridge(): OnyouProjectsBridge | null {
  return typeof window !== 'undefined' && window.onyouProjects ? window.onyouProjects : null
}

export interface ProjectsState {
  projects: readonly OnyouProjectSummary[]
  activeId: string | null
  /** context of the active project, refreshed on change / focus / before a send */
  context: ProjectContextSnapshot | null
}

let state: ProjectsState = { projects: [], activeId: null, context: null }
const listeners = new Set<() => void>()
let wired = false
let chain: Promise<void> = Promise.resolve()

function emit(next: ProjectsState): void {
  state = next
  for (const l of listeners) l()
}

/** reload the list and the active project's context from main; calls run one
 *  after another, so a refresh asked for mid-flight still sees the newest state */
export function refreshProjects(): Promise<void> {
  const bridge = projectsBridge()
  if (!bridge) return Promise.resolve()
  const run = async (): Promise<void> => {
    try {
      const { projects, activeId } = await bridge.list()
      const active = activeId ? projects.find((p) => p.id === activeId) : undefined
      let context: ProjectContextSnapshot | null = null
      if (active?.available) {
        try {
          context = await bridge.context(active.id)
        } catch {
          context = null
        }
      }
      emit({ projects, activeId: active ? active.id : null, context })
    } catch {
      // bridge failure: keep the last state
    }
  }
  chain = chain.then(run, run)
  return chain
}

function ensureWired(): void {
  if (wired) return
  const bridge = projectsBridge()
  if (!bridge) return
  wired = true
  bridge.onChanged(() => void refreshProjects())
  // AGENTS.md may have been edited outside the app; a returning window re-reads it
  window.addEventListener('focus', () => void refreshProjects())
  void refreshProjects()
}

export function getProjectsState(): ProjectsState {
  ensureWired()
  return state
}

function subscribe(listener: () => void): () => void {
  ensureWired()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useProjectsState(): ProjectsState {
  return useSyncExternalStore(subscribe, getProjectsState, getProjectsState)
}

/**
 * The project skill bound to the shared store. The panel's agent loop is built
 * once, so the skill reads the store on every turn; it stays silent (no prompt,
 * no tools, no context) while no project is active or the bridge is missing.
 */
export function createBridgedProjectSkill(): ProjectSkill {
  ensureWired()
  const id = (): string => {
    const current = state.context?.id
    if (!current) throw new Error('no project is active')
    return current
  }
  const bridge = () => {
    const b = projectsBridge()
    if (!b) throw new Error('projects are not available here')
    return b
  }
  return createProjectSkill({
    context: () => (projectsBridge() ? state.context : null),
    listFiles: (query, limit) => bridge().files(id(), query, limit),
    search: (query, limit) => bridge().search(id(), query, limit),
    read: (path, offset) => bridge().read(id(), path, offset),
    appendMemory: async (text) => {
      const result = await bridge().appendMemory(id(), text)
      if (result.applied) void refreshProjects()
      return result
    },
  })
}

function FolderIcon(): React.JSX.Element {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden>
      <path
        d="M1.75 4.25c0-.69.56-1.25 1.25-1.25h3.1l1.5 1.6h5.4c.69 0 1.25.56 1.25 1.25v6.4c0 .69-.56 1.25-1.25 1.25H3c-.69 0-1.25-.56-1.25-1.25z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** the composer's project chip: shows the active project and switches it */
export function AiProjectChip({ lang }: { readonly lang: Lang }): React.JSX.Element | null {
  const L = PROJECTS_LABELS[lang]
  const { projects, activeId } = useProjectsState()
  const [open, setOpen] = useState(false)
  const [popStyle, setPopStyle] = useState<React.CSSProperties>({})
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismissablePopover(open, close, { inside: () => [btnRef.current, popRef.current] })
  const bridge = projectsBridge()
  if (!bridge) return null
  const active = projects.find((p) => p.id === activeId)
  const pick = (id: string | null) => {
    setOpen(false)
    void bridge
      .setActive(id)
      .then(() => refreshProjects())
      .catch(() => undefined)
  }
  const toggle = () => {
    if (!open) {
      void refreshProjects()
      const rect = btnRef.current?.getBoundingClientRect()
      if (rect) setPopStyle({ left: rect.left, bottom: window.innerHeight - rect.top + 6 })
    }
    setOpen((v) => !v)
  }
  return (
    <div className="ai-project">
      <button
        ref={btnRef}
        type="button"
        className={`ai-project-chip${active ? ' on' : ''}${open ? ' open' : ''}`}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${L.chipTitle}: ${active ? active.name : L.chipNone}`}
        data-tip={active ? `${L.chipTitle}: ${active.path}` : L.chipTitle}
      >
        <FolderIcon />
        {/* no project picked: the folder icon alone (the name shows once one is picked) */}
        {active && <span className="ai-project-chip-label">{active.name}</span>}
      </button>
      {open && (
        <div ref={popRef} className="ai-plus-pop ai-project-pop" role="menu" style={popStyle}>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!active}
            className={`ai-plus-item${!active ? ' ai-project-current' : ''}`}
            onClick={() => pick(null)}
          >
            <span className="ai-plus-item-text">{L.chipNone}</span>
          </button>
          {projects.length > 0 && <div className="ai-plus-sep" />}
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === activeId}
              className={`ai-plus-item${p.id === activeId ? ' ai-project-current' : ''}`}
              disabled={!p.available || !p.consented}
              title={p.available ? p.path : `${p.path} — ${L.missing}`}
              onClick={() => pick(p.id)}
            >
              <FolderIcon />
              <span className="ai-plus-item-text">{p.name}</span>
            </button>
          ))}
          <div className="ai-plus-sep" />
          <button
            type="button"
            role="menuitem"
            className="ai-plus-item"
            onClick={() => {
              setOpen(false)
              void bridge
                .add()
                .then(() => refreshProjects())
                .catch(() => undefined)
            }}
          >
            <span className="ai-plus-item-text">{L.menuAdd}</span>
          </button>
        </div>
      )}
    </div>
  )
}
