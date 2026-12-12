/**
 * Shared types for the cloud drive core (Google Drive, iCloud Drive).
 *
 * This module is main-process only: it uses Node APIs (http, crypto, fs) and
 * must not be imported from a renderer bundle.
 */

/** Minimal fetch signature, so tests and callers can inject their own transport. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** OAuth tokens as kept by the caller's secure store. */
export interface CloudTokenSet {
  accessToken: string
  /** Absent when the provider issued no refresh token. */
  refreshToken?: string
  /** Absolute expiry, milliseconds since the Unix epoch. */
  expiresAt: number
  /** Space-separated scopes actually granted. */
  scope: string
  tokenType: string
}

/**
 * Persistence for tokens. The core never writes tokens anywhere itself: the
 * caller supplies a store backed by encrypted storage (for example Electron
 * `safeStorage`), so tokens never reach disk in plaintext through this code.
 */
export interface CloudTokenStore {
  load(): Promise<CloudTokenSet | null>
  save(tokens: CloudTokenSet): Promise<void>
  clear(): Promise<void>
}

export type CloudAuthErrorCode =
  | 'state_mismatch'
  | 'access_denied'
  | 'missing_code'
  | 'timeout'
  | 'aborted'
  | 'token_exchange_failed'
  | 'reauth_required'
  | 'not_signed_in'
  | 'config'

/** Auth failure. Messages never carry tokens, codes or raw endpoint bodies. */
export class CloudAuthError extends Error {
  readonly code: CloudAuthErrorCode
  constructor(code: CloudAuthErrorCode, message: string) {
    super(message)
    this.name = 'CloudAuthError'
    this.code = code
  }
}
