import { join } from 'node:path'
import { ipcMain, type IpcMainInvokeEvent, type SafeStorage, type WebContents } from 'electron'
import { createI18n, getUiLang } from '@genoffice/i18n'
import { connectionStrings } from '../../shared/i18n/strings-connections'
import {
  CONNECTIONS_CHANNELS,
  type ConnectionCallResult,
  type ConnectionResult,
  type ConnectionView,
} from '../../shared/connections-api'
import { readAppSettings, writeAppSetting } from '../app-settings'
import { fromMainFrame } from '../web-read-ipc'
import { ConnectionError } from './errors'
import { addressProblem, createGuardedFetch } from './guarded-fetch'
import { ConnectionsHub } from './hub'
import { createSecretStore, type SecretStore } from './secrets'
import {
  CONNECTIONS_KEY,
  connectionView,
  MAX_SERVERS,
  newConnection,
  parseConnectionsFile,
  splitSecretUrl,
  type ConnectionsFile,
  type StoredConnection,
} from './store'
import { connectionTestOrigin } from './test-origin'

const t = createI18n(connectionStrings)

export interface ConnectionsIpcDeps {
  userDataDir: () => string
  safeStorage: Pick<
    SafeStorage,
    'isEncryptionAvailable' | 'encryptString' | 'decryptString' | 'getSelectedStorageBackend'
  >
  openExternal: (url: string) => Promise<void>
  /** only Home may see, change or use a connection */
  canManage: (sender: WebContents) => boolean
  onQuit: (close: () => void) => void
  version: string
  packaged: boolean
}

/** Headers the transport owns, or that would change how the request is read */
const RESERVED_HEADER =
  /^(?:host|connection|content-.*|transfer-encoding|upgrade|te|trailer|expect|cookie|origin|accept.*|mcp-.*|last-event-id|proxy-.*|sec-.*)$/i
const HEADER_NAME = /^[A-Za-z0-9_-]{1,64}$/
const HEADER_VALUE = /^[\x21-\x7e][\x20-\x7e]{0,8190}$/

/** `Authorization` takes a scheme: a bare token gets Bearer */
export function headerValueFor(headerName: string, token: string): string {
  return headerName.toLowerCase() === 'authorization' && !/\s/.test(token)
    ? `Bearer ${token}`
    : token
}

const page = (text: string) =>
  `<!doctype html><meta charset="utf-8"><title>Onyou Office</title><body style="font:15px system-ui;margin:48px;max-width:520px">${text.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))}</body>`

/** Home › Plugins › MCP servers, and the calls the Home chat makes to them */
export function registerConnectionsIpc(deps: ConnectionsIpcDeps): void {
  const filePath = () => join(deps.userDataDir(), 'connections.json')
  const read = (): ConnectionsFile =>
    parseConnectionsFile(readAppSettings(filePath())[CONNECTIONS_KEY])
  const write = (file: ConnectionsFile) => writeAppSetting(filePath(), CONNECTIONS_KEY, file)
  let sealed: SecretStore | null = null
  const store = () =>
    (sealed ??= createSecretStore(join(deps.userDataDir(), 'connections.sealed'), {
      available: () =>
        deps.safeStorage.isEncryptionAvailable() &&
        // a Linux desktop without a keyring would only obfuscate: refuse instead
        (process.platform !== 'linux' ||
          deps.safeStorage.getSelectedStorageBackend() !== 'basic_text'),
      seal: (text) => deps.safeStorage.encryptString(text),
      open: (bytes) => deps.safeStorage.decryptString(bytes),
    }))
  const secrets: SecretStore = {
    get: (id) => store().get(id),
    set: (id, patch) => store().set(id, patch),
    clear: (id, keys) => store().clear(id, keys),
    remove: (id) => store().remove(id),
  }
  const testOrigin = connectionTestOrigin(deps.packaged)
  const hub = new ConnectionsHub({
    read,
    write,
    secrets,
    fetch: createGuardedFetch(testOrigin ? { testOrigin } : {}),
    openExternal: deps.openExternal,
    signInPage: (ok) => page(t(getUiLang(), ok ? 'signInOk' : 'signInFail')),
    clientName: 'Onyou Office',
    version: deps.version,
  })
  deps.onQuit(() => void hub.closeAll())

  const view = (server: StoredConnection): ConnectionView => {
    const secret = secrets.get(server.id)
    return connectionView(server, { signedIn: !!secret.tokens, hasToken: !!secret.headerValue })
  }
  const missing: ConnectionResult = { ok: false, error: 'server', detail: 'unknown connection' }
  const ok = (server: StoredConnection | null): ConnectionResult =>
    server ? { ok: true, view: view(server) } : missing
  const mutate = (
    id: unknown,
    change: (s: StoredConnection) => StoredConnection,
  ): ConnectionResult => {
    const file = read()
    const index = file.servers.findIndex((s) => s.id === id)
    if (index < 0) return missing
    file.servers[index] = change(file.servers[index]!)
    write(file)
    return ok(file.servers[index]!)
  }

  async function save(raw: unknown): Promise<ConnectionResult> {
    const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : ''
    const split =
      typeof input.url === 'string' && input.url.length <= 2_048
        ? splitSecretUrl(input.url.trim())
        : null
    if (!split) return { ok: false, error: 'url' }
    const address = new URL(split.url)
    if (address.origin !== testOrigin) {
      const problem = addressProblem(address)
      if (problem) return { ok: false, error: problem }
    }
    const headerName =
      typeof input.headerName === 'string' && input.headerName.trim()
        ? input.headerName.trim()
        : 'Authorization'
    const token = typeof input.token === 'string' ? input.token.trim() : undefined
    if (!HEADER_NAME.test(headerName) || RESERVED_HEADER.test(headerName)) {
      return { ok: false, error: 'header' }
    }
    const headerValue = token ? headerValueFor(headerName, token) : ''
    if (token && !HEADER_VALUE.test(headerValue)) return { ok: false, error: 'header' }

    const shown = name || address.hostname
    const file = read()
    const index = input.id === undefined ? -1 : file.servers.findIndex((s) => s.id === input.id)
    if (input.id !== undefined && index < 0) return missing
    if (index < 0 && file.servers.length >= MAX_SERVERS) return { ok: false, error: 'limit' }
    const old = index < 0 ? null : file.servers[index]!
    if (old) await hub.close(old.id)
    const server = old
      ? { ...old, name: shown, url: split.url }
      : newConnection(file, { name: shown, url: split.url })
    const stored = secrets.get(server.id)
    const moved = !!old && old.url !== split.url
    // a secret belongs to the server it was given to: a new origin never inherits one
    const newOrigin = !!old && new URL(old.url).origin !== address.origin
    const keepToken = token === undefined && !newOrigin && !!stored.headerValue
    const hasToken = !!headerValue || keepToken
    // the query is never shown, so an address saved again without one keeps it
    const query = split.query || (old && !moved ? (stored.urlQuery ?? '') : '')

    if (moved || hasToken) secrets.clear(server.id, ['tokens', 'client', 'codeVerifier'])
    if (!hasToken) secrets.clear(server.id, ['headerValue'])
    if (!query) secrets.clear(server.id, ['urlQuery'])
    if (headerValue || (query && query !== stored.urlQuery)) {
      secrets.set(server.id, {
        ...(headerValue ? { headerValue } : {}),
        ...(query ? { urlQuery: query } : {}),
      })
    }
    delete server.headerName
    if (hasToken) server.headerName = headerName
    delete server.error
    server.status = 'not-checked'
    if (moved) Object.assign(server, { tools: [], off: [], checkedAt: 0, transport: 'http' })
    // the list as it is now: another change may have landed while the old client closed
    const latest = read()
    const at = latest.servers.findIndex((s) => s.id === server.id)
    if (at >= 0) latest.servers[at] = server
    else if (old) return missing
    else latest.servers.push(server)
    write(latest)
    return ok(server)
  }

  // ---- IPC -----------------------------------------------------------------

  const handle = (
    channel: string,
    fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown,
  ): void => {
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      if (!fromMainFrame(event) || !deps.canManage(event.sender)) {
        throw new Error('connections are only available to Home')
      }
      return fn(event, ...args)
    })
  }
  /** a storage failure is an answer, not a crash */
  const guarded = async (task: () => Promise<ConnectionResult>): Promise<ConnectionResult> => {
    try {
      return await task()
    } catch (error) {
      if (error instanceof ConnectionError) return { ok: false, error: error.code }
      throw error
    }
  }

  handle(CONNECTIONS_CHANNELS.list, () => read().servers.map(view))
  handle(CONNECTIONS_CHANNELS.save, (_e, input) => guarded(() => save(input)))
  handle(CONNECTIONS_CHANNELS.remove, async (_e, id) => {
    if (typeof id !== 'string') return
    await hub.close(id)
    const file = read()
    file.servers = file.servers.filter((s) => s.id !== id)
    write(file)
    secrets.remove(id)
  })
  handle(CONNECTIONS_CHANNELS.setEnabled, async (_e, id, on) => {
    if (on !== true && typeof id === 'string') await hub.close(id)
    return mutate(id, (s) => ({ ...s, enabled: on === true }))
  })
  handle(CONNECTIONS_CHANNELS.setTool, (_e, id, tool, on) =>
    mutate(id, (s) => {
      if (typeof tool !== 'string' || !s.tools.some((x) => x.name === tool)) return s
      const off = s.off.filter((n) => n !== tool)
      return { ...s, off: on === true ? off : [...off, tool] }
    }),
  )
  handle(CONNECTIONS_CHANNELS.test, (_e, id, signIn) =>
    guarded(async () =>
      typeof id === 'string' ? ok(await hub.test(id, signIn === true)) : missing,
    ),
  )
  handle(CONNECTIONS_CHANNELS.cancelTest, async (_e, id) => {
    if (typeof id === 'string') await hub.close(id)
  })
  handle(CONNECTIONS_CHANNELS.signOut, (_e, id) =>
    guarded(async () => {
      if (typeof id !== 'string') return missing
      await hub.close(id)
      secrets.clear(id, ['tokens', 'client', 'codeVerifier'])
      return mutate(id, (s) => {
        const next: StoredConnection = { ...s, status: 'needs-sign-in' }
        delete next.error
        return next
      })
    }),
  )

  // ---- the chat ------------------------------------------------------------

  const running = new Map<string, AbortController>()
  handle(CONNECTIONS_CHANNELS.chatTools, () => hub.chatTools())
  handle(CONNECTIONS_CHANNELS.call, async (event, raw): Promise<ConnectionCallResult> => {
    const call = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    if (
      typeof call.callId !== 'string' ||
      typeof call.name !== 'string' ||
      typeof call.approved !== 'string' ||
      !call.input ||
      typeof call.input !== 'object' ||
      Array.isArray(call.input) ||
      running.has(call.callId)
    ) {
      return { output: 'Invalid connection call.', isError: true }
    }
    const controller = new AbortController()
    const abort = () => controller.abort()
    running.set(call.callId, controller)
    event.sender.once('destroyed', abort)
    try {
      return await hub.call(
        call.name,
        call.input as Record<string, unknown>,
        call.approved,
        controller.signal,
      )
    } catch (error) {
      if (controller.signal.aborted) return { output: 'Cancelled.', isError: true }
      throw error
    } finally {
      running.delete(call.callId)
      event.sender.removeListener('destroyed', abort)
    }
  })
  handle(CONNECTIONS_CHANNELS.cancelCall, (_e, id) => {
    if (typeof id === 'string') running.get(id)?.abort()
  })
}
