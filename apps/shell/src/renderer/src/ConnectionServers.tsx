import { useCallback, useEffect, useState } from 'react'
import {
  CHAT_TOOL_LIMIT,
  type ConnectionErrorCode,
  type ConnectionInput,
  type ConnectionResult,
  type ConnectionView,
} from '../../shared/connections-api'
import type { ConnectionStrings } from '../../shared/i18n/strings-connections'
import { fill, type MenuAction, type PluginItem } from './PluginDetailPage'
import { PluginDialog } from './PluginDialog'

/**
 * Home › Plugins › the user's own MCP servers: a row and a detail page each
 * (status, sign-in, tools on or off) and the dialog that adds or edits one.
 */

const ERRORS: Record<ConnectionErrorCode, keyof ConnectionStrings> = {
  url: 'errUrl',
  header: 'errHeader',
  limit: 'errLimit',
  private: 'errPrivate',
  redirect: 'errRedirect',
  token: 'errToken',
  'sign-in': 'errSignIn',
  'sign-in-unsupported': 'errSignInUnsupported',
  'sign-in-unsafe': 'errSignInUnsafe',
  unreachable: 'errUnreachable',
  timeout: 'errTimeout',
  storage: 'errStorage',
  cancelled: 'errSignIn',
  server: 'errServer',
}

export const connectionErrorText = (
  M: ConnectionStrings,
  error: { code: ConnectionErrorCode; detail?: string },
): string => fill(M[ERRORS[error.code] ?? 'errServer'], { detail: error.detail ?? '' }).trim()

export type ConnectionBusy = 'testing' | 'signing-in'

const connectionsApi = () => (typeof window === 'undefined' ? undefined : window.onyouConnections)

export function useConnections() {
  const [servers, setServers] = useState<ConnectionView[]>([])
  const [busy, setBusy] = useState<ReadonlyMap<string, ConnectionBusy>>(new Map())

  const reload = useCallback(async () => {
    const list = await connectionsApi()?.list()
    if (list) setServers(list)
  }, [])
  useEffect(() => {
    void reload().catch(() => undefined)
  }, [reload])

  /** run one change, then show what the main process has now */
  const change = async <T,>(task: () => Promise<T>): Promise<T> => {
    try {
      return await task()
    } finally {
      await reload().catch(() => undefined)
    }
  }

  return {
    available: connectionsApi() !== undefined,
    servers,
    busy,
    save: (input: ConnectionInput) => change(() => connectionsApi()!.save(input)),
    remove: (id: string) => change(() => connectionsApi()!.remove(id)),
    setEnabled: (id: string, on: boolean) => change(() => connectionsApi()!.setEnabled(id, on)),
    setTool: (id: string, tool: string, on: boolean) =>
      change(() => connectionsApi()!.setTool(id, tool, on)),
    signOut: (id: string) => change(() => connectionsApi()!.signOut(id)),
    cancel: (id: string) => connectionsApi()!.cancelTest(id),
    test: async (id: string, signIn: boolean) => {
      const mark = (state: ConnectionBusy | null) =>
        setBusy((now) => {
          const next = new Map(now)
          if (state) next.set(id, state)
          else next.delete(id)
          return next
        })
      mark(signIn ? 'signing-in' : 'testing')
      try {
        await change(() => connectionsApi()!.test(id, signIn))
      } finally {
        mark(null)
      }
    },
  }
}

export interface ConnectionItemInput {
  server: ConnectionView
  M: ConnectionStrings
  unknownLicense: string
  busy: ConnectionBusy | undefined
  onEdit: () => void
  onTest: (signIn: boolean) => void
  onCancel: () => void
  onSignOut: () => void
  onToggle: (on: boolean) => void
  onTool: (tool: string, on: boolean) => void
  onRemove: () => void
}

export function connectionStatusText(
  M: ConnectionStrings,
  server: ConnectionView,
  busy?: ConnectionBusy,
): string {
  if (busy) return busy === 'testing' ? M.testing : M.signingIn
  return {
    connected: M.connected,
    'needs-sign-in': M.needsSignIn,
    failed: M.failed,
    'not-checked': M.notChecked,
  }[server.status]
}

/** One server as a row of the Installed list, with its detail page */
export function connectionItem(input: ConnectionItemInput): PluginItem {
  const { server, M, busy } = input
  const status = connectionStatusText(M, server, busy)
  const test: MenuAction = busy
    ? { label: M.cancel, onSelect: input.onCancel }
    : server.status === 'needs-sign-in'
      ? { label: M.signIn, onSelect: () => input.onTest(true), primary: true }
      : {
          label: server.status === 'connected' ? M.refresh : M.test,
          onSelect: () => input.onTest(false),
        }
  const edit = { label: M.edit, onSelect: input.onEdit }
  const remove = { label: M.remove, danger: true, onSelect: input.onRemove }
  const signOut = server.signedIn ? [{ label: M.signOut, onSelect: input.onSignOut }] : []
  return {
    key: `mcp:${server.id}`,
    kind: 'connector',
    title: server.name,
    description: server.url,
    badge: status,
    toggle: {
      on: server.enabled,
      label: server.name,
      onChange: () => input.onToggle(!server.enabled),
    },
    menu: busy ? [test] : [test, edit, ...signOut, remove],
    detail: {
      tag: 'connector',
      pill: M.kind,
      author: server.host,
      verified: false,
      license: input.unknownLicense,
      overview: [M.overview, M.asks, M.trustWarning],
      safety: fill(M.safety, { host: server.host }),
      component: { status, action: { ...test, primary: false } },
      actions: busy ? [] : [remove, ...signOut, edit],
      extra: <ConnectionDetails {...input} />,
    },
  }
}

function ConnectionDetails({ server, M, busy, onTool }: ConnectionItemInput) {
  const on = server.tools.filter((t) => t.on && t.usable).length
  return (
    <div className="plg-mcp">
      {server.error && !busy && (
        <p className="plg-status error" role="alert">
          {connectionErrorText(M, server.error)}
        </p>
      )}
      <h2 className="plg-detail-subhead">
        {M.tools}
        {server.tools.length > 0 && (
          <span className="plg-mcp-count">{fill(M.toolCount, { on, n: server.tools.length })}</span>
        )}
      </h2>
      {on > CHAT_TOOL_LIMIT && (
        <p className="plg-hint">{fill(M.toolLimit, { n: CHAT_TOOL_LIMIT })}</p>
      )}
      {server.tools.length === 0 ? (
        <p className="plg-hint">{M.noTools}</p>
      ) : (
        <ul className="plg-installed">
          {server.tools.map((tool) => (
            <li key={tool.name} className="plg-row plg-mcp-tool">
              <span className="plg-row-text">
                <span className="plg-row-title">
                  <span className="plg-row-name">{tool.name}</span>
                  {tool.readOnly && <span className="plg-badge">{M.toolReadOnly}</span>}
                </span>
                <span className="plg-row-sub" title={tool.description}>
                  {tool.usable ? tool.description : M.toolUnusable}
                </span>
              </span>
              <button
                type="button"
                className="plg-switch"
                role="switch"
                aria-checked={tool.on && tool.usable}
                aria-label={fill(M.toolUse, { name: tool.name })}
                disabled={!tool.usable}
                onClick={() => onTool(tool.name, !tool.on)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Add or edit a server; saving closes it and the detail page shows the check */
export function ConnectionDialog({
  M,
  closeLabel,
  server,
  onClose,
  onSave,
  onSaved,
}: {
  M: ConnectionStrings
  closeLabel: string
  /** the server being edited */
  server: ConnectionView | undefined
  onClose: () => void
  onSave: (input: ConnectionInput) => Promise<ConnectionResult>
  onSaved: (id: string) => void
}) {
  const [name, setName] = useState(server?.name ?? '')
  const [url, setUrl] = useState(server?.url ?? '')
  const [token, setToken] = useState('')
  const [removeToken, setRemoveToken] = useState(false)
  const [headerName, setHeaderName] = useState(
    server?.headerName && server.headerName !== 'Authorization' ? server.headerName : '',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const stored = server?.hasToken === true && !removeToken

  const save = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const result = await onSave({
        ...(server ? { id: server.id } : {}),
        name,
        url,
        headerName,
        ...(token.trim() ? { token } : removeToken || !server ? { token: '' } : {}),
      })
      if (result.ok) onSaved(result.view.id)
      else setError(connectionErrorText(M, { code: result.error, detail: result.detail }))
    } catch (e) {
      setError(fill(M.errServer, { detail: e instanceof Error ? e.message : String(e) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PluginDialog
      title={server ? M.editServer : M.addServer}
      closeLabel={closeLabel}
      onClose={onClose}
    >
      <form
        className="plg-form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="plg-label">
          {M.name}
          <input
            className="plg-input"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="plg-label">
          {M.url}
          <input
            className="plg-input"
            maxLength={2048}
            inputMode="url"
            spellCheck={false}
            autoComplete="off"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <p className="plg-hint">{M.urlHint}</p>
        <label className="plg-label">
          {M.token}
          <input
            className="plg-input"
            type="password"
            maxLength={8000}
            spellCheck={false}
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <p className="plg-hint">{stored ? M.tokenKeep : M.tokenHint}</p>
        {server?.hasToken && !token && (
          <label className="plg-hint plg-mcp-check">
            <input
              type="checkbox"
              checked={removeToken}
              onChange={(e) => setRemoveToken(e.target.checked)}
            />
            {M.tokenRemove}
          </label>
        )}
        {(token || stored) && (
          <>
            <label className="plg-label">
              {M.headerName}
              <input
                className="plg-input"
                maxLength={64}
                spellCheck={false}
                autoComplete="off"
                placeholder="Authorization"
                value={headerName}
                onChange={(e) => setHeaderName(e.target.value)}
              />
            </label>
            <p className="plg-hint">{M.headerHint}</p>
          </>
        )}
        <p className="plg-hint">{M.trustWarning}</p>
        {error && (
          <p className="plg-status error" role="alert">
            {error}
          </p>
        )}
        <div className="plg-dialog-actions">
          <button type="button" className="plg-btn" onClick={onClose}>
            {M.cancel}
          </button>
          <button type="submit" className="plg-btn primary" disabled={busy || !url.trim()}>
            {M.saveAndTest}
          </button>
        </div>
      </form>
    </PluginDialog>
  )
}
