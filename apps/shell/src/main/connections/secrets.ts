import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type {
  OAuthClientInformationMixed,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js'
import { ConnectionError } from './errors'

/**
 * Secret values of the connections, sealed with the OS keychain
 * (Electron safeStorage) in one file beside connections.json. Nothing here
 * is ever sent to a renderer, written to a log, or put in an error message.
 */

export interface ConnectionSecrets {
  /** the query part of the address (`?oc=<key>`), kept out of connections.json */
  urlQuery?: string
  headerValue?: string
  tokens?: OAuthTokens
  client?: OAuthClientInformationMixed
  codeVerifier?: string
}

export interface Sealer {
  available(): boolean
  seal(text: string): Buffer
  open(sealed: Buffer): string
}

export interface SecretStore {
  get(id: string): ConnectionSecrets
  set(id: string, patch: Partial<ConnectionSecrets>): void
  /** drop named fields (sign-out) */
  clear(id: string, keys: readonly (keyof ConnectionSecrets)[]): void
  remove(id: string): void
}

export function createSecretStore(path: string, sealer: Sealer): SecretStore {
  let cache: Record<string, ConnectionSecrets> | null = null
  let unreadable = false
  const load = (): Record<string, ConnectionSecrets> => {
    if (cache) return cache
    if (!existsSync(path)) return (cache = {})
    try {
      const parsed: unknown = JSON.parse(sealer.open(readFileSync(path)))
      cache =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, ConnectionSecrets>)
          : {}
    } catch {
      // the keychain refused, or the file is damaged: work without the secrets now, and
      // keep a copy before anything is written over them
      unreadable = true
      cache = {}
    }
    return cache
  }
  const save = () => {
    if (!sealer.available()) {
      cache = null
      throw new ConnectionError('storage', 'Secure storage is unavailable on this computer.')
    }
    if (unreadable) {
      copyFileSync(path, `${path}.unreadable`)
      unreadable = false
    }
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporary, sealer.seal(JSON.stringify(load())), { mode: 0o600, flag: 'wx' })
      renameSync(temporary, path)
    } catch (error) {
      rmSync(temporary, { force: true })
      throw error
    }
  }
  return {
    get: (id) => ({ ...(load()[id] ?? {}) }),
    set(id, patch) {
      const all = load()
      all[id] = { ...(all[id] ?? {}), ...patch }
      save()
    },
    clear(id, keys) {
      const all = load()
      const entry = all[id]
      if (!entry) return
      for (const key of keys) delete entry[key]
      save()
    },
    remove(id) {
      const all = load()
      if (!(id in all)) return
      delete all[id]
      save()
    },
  }
}

/** An in-memory store, for tests */
export function memorySecretStore(): SecretStore {
  const all = new Map<string, ConnectionSecrets>()
  return {
    get: (id) => ({ ...(all.get(id) ?? {}) }),
    set: (id, patch) => void all.set(id, { ...(all.get(id) ?? {}), ...patch }),
    clear(id, keys) {
      const entry = all.get(id)
      if (entry) for (const key of keys) delete entry[key]
    },
    remove: (id) => void all.delete(id),
  }
}
