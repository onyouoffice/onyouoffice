/// Single validation gate for every `shell.openExternal` call in the suite.
/// URLs reaching the main process (renderer IPC, window-open handlers, links
/// embedded in documents) are untrusted; anything that is not a well-formed
/// URL on the protocol allowlist is rejected so file:, javascript:, custom
/// app schemes, etc. can never reach the OS handler.

export interface SafeExternalUrlOptions {
  /** Protocol allowlist (with trailing colon). Defaults to http/https only. */
  allowedProtocols?: readonly string[]
}

const DEFAULT_PROTOCOLS: readonly string[] = ['http:', 'https:']

/** C0 controls, DEL, C1 controls, Unicode line/paragraph separators, bidi
 *  overrides and backslashes: none belong in a link the user is sent to. */
// eslint-disable-next-line no-control-regex
const UNSAFE_URL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\\]/

/**
 * Returns the trimmed URL string when it parses and its protocol is on the
 * allowlist, otherwise null. Callers must not fall back to opening the raw
 * input. Trims because the WHATWG parser silently strips surrounding
 * whitespace, so validating the raw input but returning it verbatim would
 * hand `shell.openExternal` a URL that fails there.
 */
export function safeExternalUrl(url: unknown, options?: SafeExternalUrlOptions): string | null {
  if (typeof url !== 'string') return null
  const text = url.trim()
  // The WHATWG parser silently drops tabs/newlines and turns `\` into `/` for
  // http(s), so the string handed to the OS handler would not be the URL that
  // was checked. Refuse those instead of normalizing them.
  if (UNSAFE_URL_CHARS.test(text)) return null
  let parsed: URL
  try {
    parsed = new URL(text)
  } catch {
    return null
  }
  const allowed = options?.allowedProtocols ?? DEFAULT_PROTOCOLS
  if (!allowed.includes(parsed.protocol)) return null
  // `https://trusted.example@evil.example/` shows one host and opens another
  if (parsed.username !== '' || parsed.password !== '') return null
  return text
}
