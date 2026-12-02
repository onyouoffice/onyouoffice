import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { safeStorage } from 'electron'
import { onyouRelayBaseUrl } from './onyou-relay'

/** The signed-in relay session; the token stays in the main process. */
export interface OnyouSession {
  accessToken: string
  accountId: string
  /** how the user signed in, for the account row */
  method?: 'google' | 'apple' | 'email'
  /** the address typed for an email sign-in (the relay keeps no readable copy) */
  email?: string
}

/**
 * Sealed with the OS keychain (safeStorage) in userData. A session for another
 * relay address, or one past its expiry, reads as signed out.
 */
export interface StoredOnyouSession extends OnyouSession {
  baseUrl: string
  expiresAt: number
}

export function readOnyouAiSession(
  userData: string,
  relayUrl: string | undefined,
  allowLoopback = false,
): OnyouSession | null {
  const baseUrl = onyouRelayBaseUrl(relayUrl, allowLoopback)
  if (!baseUrl) return null
  try {
    if (!canSeal()) return null

    const sealed = readFileSync(join(userData, sessionName))
    const stored = JSON.parse(
      safeStorage.decryptString(sealed),
    ) as Partial<StoredOnyouSession> | null
    if (
      typeof stored?.baseUrl !== 'string' ||
      onyouRelayBaseUrl(stored.baseUrl, allowLoopback) !== baseUrl ||
      typeof stored.expiresAt !== 'number' ||
      !Number.isFinite(stored.expiresAt) ||
      stored.expiresAt <= Date.now() ||
      typeof stored.accountId !== 'string' ||
      !stored.accountId.trim() ||
      typeof stored.accessToken !== 'string' ||
      !stored.accessToken.trim()
    )
      return null
    const method = (['google', 'apple', 'email'] as const).find((m) => m === stored.method)
    const email =
      typeof stored.email === 'string' && stored.email.length <= 254 ? stored.email : undefined
    return {
      accessToken: stored.accessToken,
      accountId: stored.accountId,
      ...(method && { method }),
      ...(email && { email }),
    }
  } catch {
    return null
  }
}

const sessionName = 'onyou-ai-session.sealed'

function canSeal(): boolean {
  return (
    safeStorage.isEncryptionAvailable() &&
    (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
  )
}

export function saveOnyouAiSession(userData: string, session: StoredOnyouSession): void {
  if (!canSeal()) throw new Error('Secure account storage is unavailable.')
  const temporary = join(userData, sessionName + '.' + randomUUID())
  try {
    writeFileSync(temporary, safeStorage.encryptString(JSON.stringify(session)), {
      mode: 0o600,
      flag: 'wx',
    })
    renameSync(temporary, join(userData, sessionName))
  } finally {
    rmSync(temporary, { force: true })
  }
}

export function clearOnyouAiSession(userData: string): void {
  rmSync(join(userData, sessionName), { force: true })
}
