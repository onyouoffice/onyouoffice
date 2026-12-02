import { randomBytes } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The Onyou AI relay as the main process reaches it: its base URL, the two
 * headers every app request carries, and one request helper the account,
 * chat, billing and voice code share. Electron-free so it is unit-tested.
 *
 * The relay serves only this app: each request names the app version
 * (X-Onyou-Client) and this install (X-Onyou-Install), a random id made once
 * and kept in userData. Sign-in binds the session to that install id, so it
 * is never derived from the hardware or the user.
 */

/** The relay origin and path, or undefined when the address is missing or unsafe. */
export function onyouRelayBaseUrl(
  baseUrl: string | undefined,
  allowLoopback = false,
): string | undefined {
  if (!baseUrl) return
  try {
    const base = new URL(baseUrl)
    const loopback =
      allowLoopback &&
      base.protocol === 'http:' &&
      ['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname)
    if (
      (!loopback && base.protocol !== 'https:') ||
      base.username ||
      base.password ||
      base.search ||
      base.hash
    )
      return
    return base.origin + base.pathname.replace(/\/+$/, '')
  } catch {
    return
  }
}

const INSTALL_FILE = 'onyou-install-id'
const INSTALL_FORMAT = /^[A-Za-z0-9_-]{22,128}$/

/** This install's relay id: read from userData, or made (24 random bytes) and kept there. */
export function onyouInstallId(userData: string): string {
  const file = join(userData, INSTALL_FILE)
  try {
    const stored = readFileSync(file, 'utf8').trim()
    if (INSTALL_FORMAT.test(stored)) return stored
  } catch {
    // first run, or an unreadable file: make a new id below
  }
  const id = randomBytes(24).toString('base64url')
  const temporary = file + '.' + randomBytes(6).toString('hex')
  try {
    writeFileSync(temporary, id, { mode: 0o600, flag: 'wx' })
    renameSync(temporary, file)
  } catch {
    // unwritable userData: the id still works for this run
  } finally {
    rmSync(temporary, { force: true })
  }
  return id
}

/** The version part of X-Onyou-Client, limited to what the relay accepts. */
export function onyouClientHeaders(appVersion: string, installId: string): Record<string, string> {
  const version = appVersion.replace(/[^0-9A-Za-z.+-]/g, '').slice(0, 32) || '0'
  return { 'X-Onyou-Client': 'onyou-office/' + version, 'X-Onyou-Install': installId }
}

export type RelayFetch = (url: string, init: RequestInit) => Promise<Response>

export interface OnyouRelayClient {
  /** the relay base URL; undefined = Onyou AI unavailable in this build */
  readonly base: string | undefined
  /** X-Onyou-Client and X-Onyou-Install, for requests made outside `request` */
  headers(): Record<string, string>
  /** one JSON request to the relay; `access` adds the session bearer */
  request(path: string, init?: RequestInit, access?: string): Promise<Response>
}

export function createOnyouRelayClient(options: {
  base: string | undefined
  appVersion: string
  installId: () => string
  fetch?: RelayFetch
  timeoutMs?: number
}): OnyouRelayClient {
  const send = options.fetch ?? ((url, init) => fetch(url, init))
  let install: string | undefined
  const headers = () => onyouClientHeaders(options.appVersion, (install ??= options.installId()))
  return {
    base: options.base,
    headers,
    request(path, init, access) {
      if (!options.base) return Promise.reject(new Error('Onyou is unavailable.'))
      const extra = new Headers(init?.headers)
      return send(options.base + path, {
        ...init,
        redirect: 'error',
        signal: init?.signal ?? AbortSignal.timeout(options.timeoutMs ?? 12_000),
        headers: {
          ...Object.fromEntries(extra.entries()),
          ...(init?.body && typeof init.body === 'string'
            ? { 'content-type': 'application/json' }
            : {}),
          ...(access ? { authorization: 'Bearer ' + access } : {}),
          ...headers(),
        },
      })
    },
  }
}
