import { useCallback, useEffect, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  PROJECTS_LABELS,
  formatProjectsLabel,
  projectsBridge,
  refreshProjects,
  useProjectsState,
  type OnyouProjectSummary,
} from '@genoffice/ui'
import type { OnyouProjectFileSummary, OnyouProjectMemory } from '@genoffice/ui'
import type { FolderRoot } from '../../shared/home-api'
import { cloudDrivesAvailable } from './CloudDrivesSection'
import { FOLDERS_TEXT } from './folders-strings'
import './projects-section.css'

/**
 * Home › Manage folders. One folder list — the same one the sidebar tree
 * shows (default save folder + added folders). A folder can be turned on for
 * chats ("Use in chats"): main shows the consent dialog and only accepts a
 * folder that is already on the list. Turning it off forgets the consent; the
 * folder's files (AGENTS.md, .onyou/memory.md) stay on disk.
 */

/** the file manager's own name: Finder on macOS, File Explorer on Windows */
const revealLabel = (T: (typeof FOLDERS_TEXT)[Lang]) => {
  const platform = typeof navigator === 'undefined' ? '' : navigator.platform
  if (/^Mac/i.test(platform)) return T.showInFinder
  if (/^Win/i.test(platform)) return T.showInExplorer
  return T.showInFiles
}

/** a main-process error without Electron's "Error invoking remote method …" wrapper */
const errorText = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(
    /^Error invoking remote method '[^']*': (?:Error: )?/,
    '',
  )

/** the key both stores agree on: the path without trailing separators */
const keyOf = (path: string) => path.replace(/[\\/]+$/, '')

export function FoldersSection({
  lang,
  onRootsChanged,
  onOpenConnectors,
}: {
  lang: Lang
  /** the sidebar tree reloads its roots */
  onRootsChanged?: () => void
  /** Home › Plugins › Connectors: cloud drives are connected there */
  onOpenConnectors?: () => void
}) {
  const L = PROJECTS_LABELS[lang]
  const T = FOLDERS_TEXT[lang]
  const { projects } = useProjectsState()
  const [roots, setRoots] = useState<FolderRoot[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [withInstructions, setWithInstructions] = useState<ReadonlySet<string>>(new Set())

  const loadRoots = useCallback(() => {
    void window.aiOffice
      .folderRoots()
      .then(setRoots)
      .catch(() => undefined)
  }, [])

  // a folder turned on from a chat's folder chip joins the list in main: follow it
  useEffect(() => {
    loadRoots()
    void refreshProjects()
  }, [loadRoots, projects.length])

  const projectOf = (path: string): OnyouProjectSummary | undefined =>
    projects.find((p) => keyOf(p.path) === keyOf(path) && p.consented)

  // "Has instructions" on the cards: one small read per folder that is on
  const onIds = projects
    .filter((p) => p.consented && p.available)
    .map((p) => p.id)
    .join('|')
  useEffect(() => {
    const bridge = projectsBridge()
    if (!bridge?.instructions || !onIds) {
      setWithInstructions(new Set())
      return
    }
    let live = true
    const ids = onIds.split('|')
    void Promise.all(
      ids.map((id) =>
        bridge.instructions!(id)
          .then((r) => (r.text.trim() ? id : null))
          .catch(() => null),
      ),
    ).then((found) => {
      if (live) setWithInstructions(new Set(found.filter((id): id is string => id !== null)))
    })
    return () => {
      live = false
    }
  }, [onIds])

  const add = () => {
    void window.aiOffice.addFolderRoot().then((added) => {
      if (!added) return
      loadRoots()
      onRootsChanged?.()
    })
  }

  const removeFromList = (root: FolderRoot) => {
    const project = projectOf(root.path)
    const bridge = projectsBridge()
    void (async () => {
      if (project) await bridge?.remove?.(project.id)
      await window.aiOffice.removeFolderRoot(root.path)
      setSelected(null)
      loadRoots()
      onRootsChanged?.()
      void refreshProjects()
    })().catch(() => undefined)
  }

  const current = selected ? roots.find((r) => keyOf(r.path) === keyOf(selected)) : undefined
  if (current) {
    return (
      <FolderDetail
        lang={lang}
        root={current}
        project={projectOf(current.path)}
        onBack={() => setSelected(null)}
        onRemove={() => removeFromList(current)}
      />
    )
  }

  return (
    <section className="folders-section" aria-label={L.sectionTitle}>
      <h1 className="folders-title">{L.sectionTitle}</h1>
      <p className="folders-hint">{L.sectionHint}</p>
      <div className="folders-actions">
        <button type="button" className="btn btn-primary" onClick={add}>
          {L.add}
        </button>
        {onOpenConnectors && cloudDrivesAvailable() && (
          <button type="button" className="folders-cloud-link" onClick={onOpenConnectors}>
            {T.connectCloud}
          </button>
        )}
      </div>
      {roots.length === 0 ? (
        <p className="folders-hint">{T.empty}</p>
      ) : (
        <ul className="folders-grid">
          {roots.map((root) => {
            const project = projectOf(root.path)
            return (
              <li key={root.path}>
                <button
                  type="button"
                  className="folders-card"
                  onClick={() => setSelected(root.path)}
                >
                  <span className="folders-card-name">
                    <span className="folders-card-title">{root.name}</span>
                    {project && <span className="folders-badge">{T.on}</span>}
                  </span>
                  <span className="folders-card-path" title={root.path}>
                    {root.path}
                  </span>
                  {!root.readable ? (
                    <span className="folders-warn">{L.missing}</span>
                  ) : (
                    <span className="folders-card-meta">
                      {[
                        !root.removable ? T.defaultFolder : null,
                        project && withInstructions.has(project.id) ? T.hasInstructions : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function FolderDetail({
  lang,
  root,
  project,
  onBack,
  onRemove,
}: {
  lang: Lang
  root: FolderRoot
  project: OnyouProjectSummary | undefined
  onBack: () => void
  onRemove: () => void
}) {
  const L = PROJECTS_LABELS[lang]
  const T = FOLDERS_TEXT[lang]
  const bridge = projectsBridge()
  const on = !!project
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'instructions' | 'memory' | 'files'>('instructions')

  const toggle = () => {
    if (!bridge || busy) return
    setBusy(true)
    const done = on && project ? bridge.remove?.(project.id) : bridge.enable?.(root.path)
    void Promise.resolve(done)
      .then(() => refreshProjects())
      .catch(() => undefined)
      .finally(() => setBusy(false))
  }

  return (
    <section className="folders-section folders-detail" aria-label={root.name}>
      <button type="button" className="folders-back" onClick={onBack}>
        ← {T.back}
      </button>
      <h1 className="folders-title">{root.name}</h1>
      <div className="folders-path-row">
        <span className="folders-card-path" title={root.path}>
          {root.path}
        </span>
        <span className="folders-path-actions">
          {root.readable && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void window.aiOffice.revealPath(root.path)}
            >
              {revealLabel(T)}
            </button>
          )}
          {root.removable && (
            <button type="button" className="btn btn-secondary" onClick={onRemove}>
              {L.remove}
            </button>
          )}
        </span>
      </div>

      {!root.readable ? (
        <div className="folders-switch-card">
          <div className="folders-switch-text">
            <span className="folders-switch-label">{L.missing}</span>
            <span className="folders-switch-hint">{T.missingHint}</span>
          </div>
        </div>
      ) : (
        <>
          <div className="folders-switch-card">
            <button
              className="set-switch"
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={T.useInChats}
              disabled={busy || !bridge?.enable}
              onClick={toggle}
            />
            <div className="folders-switch-text">
              <span className="folders-switch-label">{T.useInChats}</span>
              <span className="folders-switch-hint">{T.useInChatsHint}</span>
            </div>
            <span className="folders-switch-state">{on ? T.on : T.off}</span>
          </div>
          <div className="folders-tabs" role="tablist" aria-label={root.name}>
            {(['instructions', 'memory', 'files'] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`folders-tab${tab === key ? ' active' : ''}`}
                onClick={() => setTab(key)}
              >
                {T[key]}
              </button>
            ))}
          </div>
          {!on || !project ? (
            <p className="folders-hint">{T.turnOnFirst}</p>
          ) : tab === 'instructions' ? (
            <InstructionsPanel lang={lang} project={project} writable={root.usable} />
          ) : tab === 'memory' ? (
            <MemoryPanel lang={lang} project={project} writable={root.usable} />
          ) : (
            <FilesPanel lang={lang} project={project} />
          )}
        </>
      )}
    </section>
  )
}

function InstructionsPanel({
  lang,
  project,
  writable,
}: {
  lang: Lang
  project: OnyouProjectSummary
  writable: boolean
}) {
  const L = PROJECTS_LABELS[lang]
  const T = FOLDERS_TEXT[lang]
  const bridge = projectsBridge()
  const [text, setText] = useState<string | null>(null)
  const [saved, setSaved] = useState('')
  const [source, setSource] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    setText(null)
    setStatus(null)
    void projectsBridge()
      ?.instructions?.(project.id)
      .then((r) => {
        if (!live) return
        setText(r.text)
        setSaved(r.text)
        setSource(r.source)
      })
      .catch((e: unknown) => {
        if (!live) return
        setText('')
        setStatus(e instanceof Error ? e.message : String(e))
      })
    return () => {
      live = false
    }
  }, [project.id])

  const save = () => {
    if (!bridge?.saveInstructions || text === null) return
    setSaving(true)
    setStatus(null)
    bridge
      .saveInstructions(project.id, text)
      .then((r) => {
        setSaved(text)
        setSource(r.source)
        setStatus(T.saved)
      })
      .catch((e: unknown) => {
        setStatus(
          formatProjectsLabel(L.saveFailed, { error: e instanceof Error ? e.message : String(e) }),
        )
      })
      .finally(() => setSaving(false))
  }

  const sep = project.path.includes('\\') ? '\\' : '/'
  const target = `${keyOf(project.path)}${sep}${source ?? 'AGENTS.md'}`
  return (
    <div className="folders-instructions">
      <p className="folders-hint">{T.instructionsHint}</p>
      {!writable && <p className="folders-warn">{T.readOnly}</p>}
      <textarea
        className="projects-editor-text folders-textarea"
        value={text ?? ''}
        disabled={text === null || !writable}
        placeholder={L.instructionsPlaceholder}
        spellCheck={false}
        aria-label={T.instructions}
        onChange={(e) => {
          setText(e.target.value)
          setStatus(null)
        }}
      />
      <div className="folders-save-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={text === null || saving || !writable || text === saved}
          onClick={save}
        >
          {L.save}
        </button>
        <span className="folders-save-note">{status ?? T.savesTo.replace('{path}', target)}</span>
      </div>
    </div>
  )
}

function MemoryPanel({
  lang,
  project,
  writable,
}: {
  lang: Lang
  project: OnyouProjectSummary
  writable: boolean
}) {
  const T = FOLDERS_TEXT[lang]
  const L = PROJECTS_LABELS[lang]
  const bridge = projectsBridge()
  const [memory, setMemory] = useState<OnyouProjectMemory | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [undo, setUndo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setMemory(null)
    void projectsBridge()
      ?.memory?.(project.id)
      .then((m) => {
        if (live) setMemory(m)
      })
      .catch((e: unknown) => {
        if (live) setError(errorText(e))
      })
    return () => {
      live = false
    }
  }, [project.id])

  const write = (text: string, previous: string | null) => {
    if (!bridge?.saveMemory) return
    setError(null)
    void bridge
      .saveMemory(project.id, text, memory?.text)
      .then((m) => {
        setMemory(m)
        setUndo(previous)
        setEditing(null)
        setConfirmClear(false)
      })
      .catch((e: unknown) => {
        const message = errorText(e)
        if (/changed meanwhile/.test(message)) {
          // a chat added an approved note: show the file as it is now
          setUndo(null)
          setEditing(null)
          setConfirmClear(false)
          setError(T.memoryStale)
          void bridge
            .memory?.(project.id)
            .then(setMemory)
            .catch(() => undefined)
          return
        }
        setError(formatProjectsLabel(L.saveFailed, { error: message }))
      })
  }

  if (!memory) return error ? <p className="folders-warn">{error}</p> : null
  const chars = memory.notes.join('\n\n').length
  return (
    <div className="folders-panel">
      <p className="folders-hint">{T.memoryHint}</p>
      <p className="folders-meta-line">
        {T.memoryCount
          .replace('{n}', memory.notes.length.toLocaleString())
          .replace('{chars}', chars.toLocaleString())
          .replace('{limit}', memory.limit.toLocaleString())}
        {chars > memory.limit ? ` · ${T.memoryOver}` : ''}
      </p>
      {editing !== null ? (
        <>
          <textarea
            className="projects-editor-text folders-textarea"
            value={editing}
            spellCheck={false}
            aria-label={T.memory}
            onChange={(e) => setEditing(e.target.value)}
          />
          <div className="folders-save-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => write(editing, memory.text)}
            >
              {L.save}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
              {L.cancel}
            </button>
            <span className="folders-save-note">{T.memoryFile}</span>
          </div>
        </>
      ) : memory.notes.length === 0 ? (
        <p className="folders-hint">{T.memoryEmpty}</p>
      ) : (
        <ul className="folders-notes">
          {memory.notes.map((note, i) => (
            <li key={`${i}:${note.slice(0, 24)}`}>
              <span className="folders-note-text">{note}</span>
              {writable && (
                <button
                  type="button"
                  className="folders-link"
                  onClick={() =>
                    write(memory.notes.filter((_, j) => j !== i).join('\n\n'), memory.text)
                  }
                >
                  {T.delete}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing === null && writable && (
        <div className="folders-save-row folders-memory-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setEditing(memory.notes.join('\n\n'))}
          >
            {T.editAll}
          </button>
          {memory.notes.length > 0 &&
            (confirmClear ? (
              <>
                <span className="folders-save-note">{T.clearConfirm}</span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => write('', memory.text)}
                >
                  {T.clearAll}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setConfirmClear(false)}
                >
                  {L.cancel}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmClear(true)}
              >
                {T.clearAll}…
              </button>
            ))}
        </div>
      )}
      {undo !== null && editing === null && (
        <p className="folders-meta-line">
          {T.changed}{' '}
          <button type="button" className="folders-link" onClick={() => write(undo, null)}>
            {T.undo}
          </button>
        </p>
      )}
      {error && <p className="folders-warn">{error}</p>}
    </div>
  )
}

function FilesPanel({ lang, project }: { lang: Lang; project: OnyouProjectSummary }) {
  const T = FOLDERS_TEXT[lang]
  const [summary, setSummary] = useState<OnyouProjectFileSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setSummary(null)
    void projectsBridge()
      ?.fileSummary?.(project.id)
      .then((s) => {
        if (live) setSummary(s)
      })
      .catch((e: unknown) => {
        if (live) setError(errorText(e))
      })
    return () => {
      live = false
    }
  }, [project.id])

  if (!summary) return error ? <p className="folders-warn">{error}</p> : null
  const kinds = (['documents', 'spreadsheets', 'presentations', 'pdf', 'other'] as const)
    .filter((k) => summary.byKind[k] > 0)
    .map((k) => `${T.kinds[k]} ${summary.byKind[k].toLocaleString()}`)
  const hidden = summary.excluded.length + summary.excludedMore + summary.hiddenFiles
  return (
    <div className="folders-panel">
      <p className="folders-hint">{T.filesHint}</p>
      <div className="folders-summary">
        <strong>{T.filesCount.replace('{n}', summary.total.toLocaleString())}</strong>
        {kinds.length > 0 && <span>{kinds.join(' · ')}</span>}
      </div>
      {summary.truncated && <p className="folders-meta-line">{T.filesTruncated}</p>}
      <h3 className="folders-subtitle folders-subtitle-small">
        {T.notRead.replace('{n}', hidden.toLocaleString())}
      </h3>
      {hidden === 0 ? (
        <p className="folders-hint">{T.notReadNone}</p>
      ) : (
        <ul className="folders-excluded">
          {summary.excluded.map((e) => (
            <li key={e.rel}>
              <span className="folders-excluded-name">
                {e.rel}
                {e.isDir ? '/' : ''}
              </span>
              <span className="folders-excluded-why">{T.reasons[e.reason]}</span>
            </li>
          ))}
          {summary.hiddenFiles > 0 && (
            <li>
              <span className="folders-excluded-name">
                {T.hiddenFiles.replace('{n}', summary.hiddenFiles.toLocaleString())}
              </span>
              <span className="folders-excluded-why">{T.reasons.hidden}</span>
            </li>
          )}
          {summary.excludedMore > 0 && (
            <li className="folders-meta-line">
              {T.andMore.replace('{n}', summary.excludedMore.toLocaleString())}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
