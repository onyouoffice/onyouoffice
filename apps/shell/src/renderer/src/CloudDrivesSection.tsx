import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Lang } from '@genoffice/i18n'
import type { FolderRoot } from '../../shared/home-api'
import type { CloudDriveFile, CloudDriveStatus } from '../../shared/cloud-drive-api'
import { FOLDERS_TEXT } from './folders-strings'
import './projects-section.css'

/**
 * Home › Cloud drives, its own page beside Manage folders. iCloud Drive joins
 * the folder list in one click (it stays a normal local folder); Google Drive
 * (drive.file) signs in through the browser, imports one file at a time into
 * a folder on the list and uploads a picked file.
 */

/** this build's preload offers the cloud drive bridge */
export const cloudDrivesAvailable = (): boolean =>
  typeof window !== 'undefined' && !!window.onyouCloudDrive

type Busy = 'icloud' | 'id' | 'connect' | 'disconnect' | 'import' | 'upload' | null

/**
 * The running operation and its outcome live outside the component: leaving
 * Cloud drives during a Google sign-in (which waits for the browser) and
 * coming back still shows Cancel, and the result lands even while the page
 * is not mounted.
 */
interface CloudDriveOpState {
  busy: Busy
  error: string | null
  notice: string | null
  status: CloudDriveStatus | null
}
let opState: CloudDriveOpState = { busy: null, error: null, notice: null, status: null }
const opListeners = new Set<() => void>()
const setOp = (patch: Partial<CloudDriveOpState>) => {
  opState = { ...opState, ...patch }
  for (const listener of opListeners) listener()
}
const subscribeOp = (listener: () => void) => {
  opListeners.add(listener)
  return () => {
    opListeners.delete(listener)
  }
}
const readOp = () => opState
/** tests: start from no operation and no status */
export const resetCloudDriveOpState = () =>
  setOp({ busy: null, error: null, notice: null, status: null })

/** a main-process error without Electron's "Error invoking remote method …" wrapper */
const errorText = (e: unknown) =>
  (e instanceof Error ? e.message : String(e)).replace(
    /^Error invoking remote method '[^']*': (?:Error: )?/,
    '',
  )

export function CloudDrivesSection({
  lang,
  onRootsChanged,
}: {
  lang: Lang
  /** the sidebar tree reloads its roots (iCloud Drive joined the folder list) */
  onRootsChanged?: () => void
}) {
  const [roots, setRoots] = useState<FolderRoot[]>([])
  const loadRoots = useCallback(() => {
    void window.aiOffice
      .folderRoots()
      .then(setRoots)
      .catch(() => undefined)
  }, [])
  useEffect(loadRoots, [loadRoots])
  const C = FOLDERS_TEXT[lang].cloud
  const api = typeof window === 'undefined' ? undefined : window.onyouCloudDrive
  const { busy, error, notice, status } = useSyncExternalStore(subscribeOp, readOp, readOp)
  const setBusy = (next: Busy) => setOp({ busy: next })
  const setError = (next: string | null) => setOp({ error: next })
  const setNotice = (next: string | null) => setOp({ notice: next })
  const [editingId, setEditingId] = useState(false)
  const [idDraft, setIdDraft] = useState('')
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const [files, setFiles] = useState<CloudDriveFile[] | null>(null)
  const [fileId, setFileId] = useState<string | null>(null)
  const usableRoots = roots.filter((r) => r.usable)
  const [target, setTarget] = useState('')
  const targetFolder = usableRoots.some((r) => r.path === target)
    ? target
    : (usableRoots[0]?.path ?? '')

  const rootKeys = roots.map((r) => r.path).join('|')
  const refresh = useCallback(() => {
    if (!api) return
    void api
      .status()
      .then((next) => setOp({ status: next }))
      .catch(() => undefined)
  }, [api])
  useEffect(refresh, [refresh, rootKeys])

  const page = (children?: ReactNode) => (
    <section className="folders-section cloud-drives-section" aria-label={C.title}>
      <h1 className="folders-title">{C.title}</h1>
      <p className="folders-hint">{C.hint}</p>
      {children}
    </section>
  )

  if (!api) return page(<p className="folders-hint">{C.unavailable}</p>)
  if (!status) return page()

  const run = async (
    kind: NonNullable<typeof busy>,
    action: () => Promise<{ ok: boolean; message?: string }>,
  ): Promise<boolean> => {
    setBusy(kind)
    setError(null)
    setNotice(null)
    try {
      const res = await action()
      if (!res.ok) setError(res.message ?? null)
      return res.ok
    } catch (e) {
      setError(errorText(e))
      return false
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const addICloud = () =>
    void run('icloud', async () => {
      const res = await api.addICloudFolder()
      if (res.ok) {
        loadRoots()
        onRootsChanged?.()
      }
      return res
    })

  const saveId = () =>
    void run('id', () => api.setGoogleClientId(idDraft)).then((ok) => {
      if (ok) setEditingId(false)
    })

  const loadFiles = (q: string) => {
    setError(null)
    setFiles(null)
    void api
      .listGoogleFiles(q)
      .then((res) => {
        if (res.ok) setFiles(res.files)
        else {
          setFiles([])
          setError(res.message)
        }
      })
      .catch((e: unknown) => {
        setFiles([])
        setError(errorText(e))
      })
  }

  const openPicker = () => {
    setPicking(true)
    setFileId(null)
    loadFiles(query)
  }

  const importFile = () => {
    if (!fileId || !targetFolder) return
    void (async () => {
      setBusy('import')
      setError(null)
      setNotice(null)
      try {
        const res = await api.importGoogleFile({ fileId, targetFolder })
        if (res.ok) {
          setNotice(C.imported.replace('{path}', res.localPath))
          setPicking(false)
        } else setError(res.message)
      } catch (e) {
        setError(errorText(e))
      } finally {
        setBusy(null)
      }
    })()
  }

  const uploadFile = () => {
    void (async () => {
      setBusy('upload')
      setError(null)
      setNotice(null)
      try {
        const res = await api.uploadGoogleFile()
        if (res.ok) {
          setNotice(C.uploaded.replace('{name}', res.name))
          if (picking) loadFiles(query)
        } else if (!('cancelled' in res)) setError(res.message)
      } catch (e) {
        setError(errorText(e))
      } finally {
        setBusy(null)
      }
    })()
  }

  const g = status.google
  const showIdForm = editingId

  return page(
    <div className="folders-cloud">
      {status.icloud.available && (
        <div className="folders-cloud-row">
          <div className="folders-cloud-text">
            <span className="folders-cloud-name">{C.icloud}</span>
            <span className="folders-cloud-sub" title={status.icloud.path}>
              {status.icloud.path}
            </span>
          </div>
          <div className="folders-cloud-actions">
            {status.icloud.added ? (
              <span className="folders-cloud-muted">{C.added}</span>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy !== null}
                onClick={addICloud}
              >
                {C.addToFolders}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="folders-cloud-row">
        <div className="folders-cloud-text">
          <span className="folders-cloud-name">
            {C.google}
            {g.connected && <span className="folders-badge">{C.connected}</span>}
          </span>
          <span className="folders-cloud-sub">
            {g.encryptionAvailable ? (g.email ?? C.googleScope) : C.noEncryption}
          </span>
        </div>
        <div className="folders-cloud-actions">
          {!g.configured && !showIdForm && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy !== null}
              onClick={() => {
                setIdDraft('')
                setEditingId(true)
              }}
            >
              {C.configure}
            </button>
          )}
          {g.configured && !g.connected && !showIdForm && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy !== null || !g.encryptionAvailable}
                onClick={() => void run('connect', () => api.connectGoogle())}
              >
                {busy === 'connect' ? C.connecting : C.connect}
              </button>
              {busy === 'connect' && (
                // the sign-in waits up to five minutes for the browser: let it go sooner
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void api.disconnectGoogle().catch(() => undefined)}
                >
                  {C.cancel}
                </button>
              )}
              {!g.fromEnv && busy !== 'connect' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy !== null}
                  onClick={() => {
                    setIdDraft(g.clientId ?? '')
                    setEditingId(true)
                  }}
                >
                  {C.editId}
                </button>
              )}
            </>
          )}
          {g.connected && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy !== null}
                onClick={() => (picking ? setPicking(false) : openPicker())}
              >
                {picking ? C.close : C.importFile}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy !== null}
                onClick={uploadFile}
              >
                {busy === 'upload' ? C.uploading : C.uploadFile}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy !== null}
                onClick={() =>
                  void run('disconnect', () => api.disconnectGoogle()).then(() => setPicking(false))
                }
              >
                {C.disconnect}
              </button>
            </>
          )}
        </div>
      </div>

      {showIdForm && (
        <form
          className="folders-cloud-form"
          onSubmit={(e) => {
            e.preventDefault()
            saveId()
          }}
        >
          <label className="folders-cloud-label" htmlFor="cloud-client-id">
            {C.clientIdLabel}
          </label>
          <div className="folders-cloud-inline">
            <input
              id="cloud-client-id"
              className="folders-cloud-input"
              value={idDraft}
              placeholder={C.clientIdPlaceholder}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setIdDraft(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={busy !== null}>
              {C.save}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setEditingId(false)}>
              {C.cancel}
            </button>
          </div>
          <span className="folders-cloud-sub">{C.clientIdHint}</span>
        </form>
      )}

      {g.connected && picking && (
        <div className="folders-cloud-picker">
          <form
            className="folders-cloud-inline"
            onSubmit={(e) => {
              e.preventDefault()
              loadFiles(query)
            }}
          >
            <input
              className="folders-cloud-input"
              value={query}
              placeholder={C.searchPlaceholder}
              aria-label={C.search}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              {C.search}
            </button>
          </form>
          {files === null ? (
            <p className="folders-cloud-sub">…</p>
          ) : files.length === 0 ? (
            <p className="folders-cloud-sub">{C.noFiles}</p>
          ) : (
            <ul className="folders-cloud-files" role="listbox" aria-label={C.importFile}>
              {files.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={fileId === f.id}
                    className={`folders-cloud-file${fileId === f.id ? ' selected' : ''}`}
                    onClick={() => setFileId(f.id)}
                  >
                    <span className="folders-cloud-file-name" title={f.name}>
                      {f.name}
                    </span>
                    {f.isWorkspace && <span className="folders-cloud-muted">{C.exported}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="folders-cloud-inline">
            <label className="folders-cloud-label" htmlFor="cloud-import-target">
              {C.saveTo}
            </label>
            <select
              id="cloud-import-target"
              className="folders-cloud-input"
              value={targetFolder}
              onChange={(e) => setTarget(e.target.value)}
            >
              {usableRoots.map((r) => (
                <option key={r.path} value={r.path}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy !== null || !fileId || !targetFolder}
              onClick={importFile}
            >
              {busy === 'import' ? C.importing : C.import}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="folders-cloud-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="folders-cloud-note" role="status" title={notice}>
          {notice}
        </p>
      )}
    </div>,
  )
}
