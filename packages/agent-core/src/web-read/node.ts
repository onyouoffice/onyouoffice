/**
 * Node entry of the web page reader (main process, CLI): the bounded,
 * SSRF-guarded fetcher plus the guard and extractor it is built from.
 */
export {
  httpHop,
  readUrl,
  ReadUrlError,
  truncateText,
  READ_URL_DEFAULT_MAX_BYTES,
  READ_URL_DEFAULT_MAX_CHARS,
  READ_URL_DEFAULT_TIMEOUT_MS,
  READ_URL_MAX_REDIRECTS,
} from './read-url'
export type {
  HopFn,
  HopRequest,
  HopResponse,
  ReadUrlContentKind,
  ReadUrlErrorCode,
  ReadUrlOptions,
  ReadUrlResult,
} from './read-url'
export {
  ALLOWED_PORTS,
  checkTarget,
  checkUrlSyntax,
  defaultLookup,
  hostOf,
  isIpLiteral,
  isPublicAddress,
  UrlBlockedError,
} from './ssrf'
export type { BlockReason, CheckedTarget, LookupFn, ResolvedAddress } from './ssrf'
export { decodeEntities, htmlToText } from './extract'
export type { ExtractedPage } from './extract'
export * from './index'
