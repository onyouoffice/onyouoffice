/**
 * Google Drive v3 REST client for office documents: list, download (with
 * Google Docs / Sheets / Slides export) and multipart upload.
 *
 * Under the default `drive.file` scope, Drive only shows this app the files
 * it created or that the user opened with it (for example through the Google
 * Picker). `listFiles` therefore returns that subset, not the user's whole
 * Drive; a broader scope must be requested explicitly to see more.
 */
import { randomBytes } from 'node:crypto'
import type { FetchLike } from './types'

export const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3'
export const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
/** Hard ceiling for any download; a configured limit may only be lower. */
export const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024
export const DEFAULT_MAX_DOWNLOAD_BYTES = MAX_DOWNLOAD_BYTES

/** Throws unless `limit` is a finite byte count in (0, MAX_DOWNLOAD_BYTES]. */
export function assertDownloadLimit(limit: number): number {
  if (
    typeof limit !== 'number' ||
    !Number.isFinite(limit) ||
    limit <= 0 ||
    limit > MAX_DOWNLOAD_BYTES
  ) {
    throw new RangeError(
      `Download limit must be a finite number of bytes in (0, ${MAX_DOWNLOAD_BYTES}]`,
    )
  }
  return limit
}

// RFC 6838 restricted-name characters: type "/" subtype, no parameters, no CR/LF.
const MIME_TYPE_RE =
  /^[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]{0,126}\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]{0,126}$/

/** Refuses a MIME type that could break out of a multipart header line. */
export function assertMimeType(mimeType: string): string {
  if (typeof mimeType !== 'string' || !MIME_TYPE_RE.test(mimeType)) {
    throw new DriveApiError(0, 'invalid_mime_type', 'Invalid MIME type')
  }
  return mimeType
}

export type OfficeExtension = 'docx' | 'xlsx' | 'pptx' | 'pdf'

export const OFFICE_MIME_TYPES: Readonly<Record<OfficeExtension, string>> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  pdf: 'application/pdf',
}

export const GOOGLE_WORKSPACE_MIME = {
  document: 'application/vnd.google-apps.document',
  spreadsheet: 'application/vnd.google-apps.spreadsheet',
  presentation: 'application/vnd.google-apps.presentation',
} as const

/** Office format each Google Workspace type exports to by default. */
export const WORKSPACE_EXPORT_DEFAULT: Readonly<Record<string, OfficeExtension>> = {
  [GOOGLE_WORKSPACE_MIME.document]: 'docx',
  [GOOGLE_WORKSPACE_MIME.spreadsheet]: 'xlsx',
  [GOOGLE_WORKSPACE_MIME.presentation]: 'pptx',
}

const EXTENSION_BY_MIME: Readonly<Record<string, OfficeExtension>> = Object.fromEntries(
  Object.entries(OFFICE_MIME_TYPES).map(([ext, mime]) => [mime, ext as OfficeExtension]),
)

export function isWorkspaceMimeType(mimeType: string): boolean {
  return mimeType in WORKSPACE_EXPORT_DEFAULT
}

export function officeExtensionForMime(mimeType: string): OfficeExtension | null {
  return EXTENSION_BY_MIME[mimeType] ?? null
}

/**
 * Export target for a file: the Workspace default (docx/xlsx/pptx), or pdf
 * when asked. Null for a type Drive cannot export (or a native file).
 */
export function exportTargetFor(
  mimeType: string,
  format?: 'pdf',
): { extension: OfficeExtension; mimeType: string } | null {
  const def = WORKSPACE_EXPORT_DEFAULT[mimeType]
  if (!def) return null
  const extension = format ?? def
  return { extension, mimeType: OFFICE_MIME_TYPES[extension] }
}

// ---------------------------------------------------------------------------
// Query building
// ---------------------------------------------------------------------------

/** Escapes a value for a single-quoted Drive query literal: `\` first, then `'`. */
export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

const DRIVE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/

/** Drive ids are URL-safe tokens; anything else is refused before it reaches a path or query. */
export function assertDriveId(id: string, what = 'file id'): string {
  if (typeof id !== 'string' || !DRIVE_ID_RE.test(id))
    throw new DriveApiError(0, 'invalid_id', `Invalid Drive ${what}`)
  return id
}

export interface ListFilesOptions {
  /** Case-insensitive substring of the file name. */
  nameContains?: string
  /** Only direct children of this folder. */
  folderId?: string
  /** Include Google Docs / Sheets / Slides (exportable). Default true. */
  includeWorkspace?: boolean
  pageSize?: number
  pageToken?: string
  orderBy?: string
  signal?: AbortSignal
}

export type ListQueryOptions = Pick<
  ListFilesOptions,
  'nameContains' | 'folderId' | 'includeWorkspace'
>

export function buildListQuery(opts: ListQueryOptions = {}): string {
  const mimes = [
    ...Object.values(OFFICE_MIME_TYPES),
    ...(opts.includeWorkspace === false ? [] : Object.values(GOOGLE_WORKSPACE_MIME)),
  ]
  const clauses = [
    'trashed = false',
    `(${mimes.map((m) => `mimeType = '${escapeDriveQueryValue(m)}'`).join(' or ')})`,
  ]
  if (opts.nameContains) clauses.push(`name contains '${escapeDriveQueryValue(opts.nameContains)}'`)
  if (opts.folderId)
    clauses.push(`'${escapeDriveQueryValue(assertDriveId(opts.folderId, 'folder id'))}' in parents`)
  return clauses.join(' and ')
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface DriveFile {
  id: string
  name: string
  mimeType: string
  modifiedTime?: string
  /** Bytes; absent for Google Workspace files. */
  size?: number
  parents?: string[]
  webViewLink?: string
  /** True for Google Docs / Sheets / Slides, which are exported on download. */
  isWorkspace: boolean
}

export interface DriveFileList {
  files: DriveFile[]
  nextPageToken?: string
}

export interface DownloadedFile {
  id: string
  /** File name, with the export extension appended for Workspace files. */
  name: string
  mimeType: string
  extension: OfficeExtension
  sourceMimeType: string
  exported: boolean
  bytes: Uint8Array
}

export interface DownloadOptions {
  /** Export Workspace files as PDF instead of their Office format. */
  exportFormat?: 'pdf'
  signal?: AbortSignal
}

export interface UploadOptions {
  /** Update this existing file; create a new one when absent. */
  fileId?: string
  name: string
  mimeType: string
  data: Uint8Array
  /** Parent folders for a new file (ignored on update). */
  parents?: string[]
  signal?: AbortSignal
}

export class DriveApiError extends Error {
  readonly status: number
  readonly reason: string
  constructor(status: number, reason: string, message: string) {
    super(message)
    this.name = 'DriveApiError'
    this.status = status
    this.reason = reason
  }
}

export interface GoogleDriveClientConfig {
  /** Supplies a bearer token; `forceRefresh` is set after a 401. */
  getAccessToken: (opts?: { forceRefresh?: boolean }) => Promise<string>
  fetch?: FetchLike
  maxDownloadBytes?: number
  apiBase?: string
  uploadBase?: string
}

const FILE_FIELDS = 'id,name,mimeType,modifiedTime,size,parents,webViewLink'

interface RawDriveFile {
  id?: string
  name?: string
  mimeType?: string
  modifiedTime?: string
  size?: string
  parents?: string[]
  webViewLink?: string
}

function toDriveFile(raw: RawDriveFile): DriveFile {
  const size = raw.size !== undefined ? Number(raw.size) : undefined
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    mimeType: String(raw.mimeType ?? ''),
    ...(raw.modifiedTime ? { modifiedTime: raw.modifiedTime } : {}),
    ...(size !== undefined && Number.isFinite(size) ? { size } : {}),
    ...(raw.parents ? { parents: raw.parents } : {}),
    ...(raw.webViewLink ? { webViewLink: raw.webViewLink } : {}),
    isWorkspace: isWorkspaceMimeType(String(raw.mimeType ?? '')),
  }
}

async function toApiError(res: Response): Promise<DriveApiError> {
  let reason = 'http_error'
  try {
    const body = (await res.json()) as {
      error?: { errors?: { reason?: string }[]; status?: string }
    }
    const r = body.error?.errors?.[0]?.reason ?? body.error?.status
    if (typeof r === 'string' && /^[A-Za-z_]{1,64}$/.test(r)) reason = r
  } catch {
    // non-JSON error body
  }
  return new DriveApiError(
    res.status,
    reason,
    `Google Drive request failed (HTTP ${res.status}, ${reason})`,
  )
}

function concatBytes(parts: Uint8Array[], total: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(total))
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.byteLength
  }
  return out
}

/** Reads a response body, aborting as soon as it passes `maxBytes`. */
export async function readBodyCapped(res: Response, maxBytes: number): Promise<Uint8Array> {
  assertDownloadLimit(maxBytes)
  const declared = Number(res.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) {
    await res.body?.cancel().catch(() => {})
    throw new DriveApiError(
      res.status,
      'too_large',
      `File exceeds the ${maxBytes}-byte download limit`,
    )
  }
  if (!res.body) return new Uint8Array(0)
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => {})
      throw new DriveApiError(
        res.status,
        'too_large',
        `File exceeds the ${maxBytes}-byte download limit`,
      )
    }
    chunks.push(value)
  }
  return concatBytes(chunks, total)
}

/** Builds a multipart/related body (JSON metadata + media) as raw bytes. */
export function buildMultipartBody(
  metadata: Record<string, unknown>,
  mimeType: string,
  data: Uint8Array,
  boundary: string,
): Uint8Array<ArrayBuffer> {
  assertMimeType(mimeType)
  const enc = new TextEncoder()
  const head = enc.encode(
    `--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`,
  )
  const tail = enc.encode(`\r\n--${boundary}--\r\n`)
  return concatBytes([head, data, tail], head.byteLength + data.byteLength + tail.byteLength)
}

function withExtension(name: string, extension: OfficeExtension): string {
  return name.toLowerCase().endsWith(`.${extension}`) ? name : `${name}.${extension}`
}

export class GoogleDriveClient {
  private readonly cfg: GoogleDriveClientConfig
  private readonly fetchImpl: FetchLike
  readonly maxDownloadBytes: number
  private readonly apiBase: string
  private readonly uploadBase: string

  constructor(cfg: GoogleDriveClientConfig) {
    this.cfg = cfg
    this.fetchImpl = cfg.fetch ?? ((input, init) => fetch(input, init))
    this.maxDownloadBytes = assertDownloadLimit(cfg.maxDownloadBytes ?? DEFAULT_MAX_DOWNLOAD_BYTES)
    this.apiBase = cfg.apiBase ?? DRIVE_API_BASE
    this.uploadBase = cfg.uploadBase ?? DRIVE_UPLOAD_BASE
  }

  /** Authorized request; on 401 refreshes the token once and retries. */
  private async request(url: string, init: RequestInit = {}): Promise<Response> {
    const send = async (forceRefresh: boolean) => {
      const token = await this.cfg.getAccessToken(forceRefresh ? { forceRefresh: true } : undefined)
      const headers = new Headers(init.headers)
      headers.set('Authorization', `Bearer ${token}`)
      return this.fetchImpl(url, { ...init, headers })
    }
    let res = await send(false)
    if (res.status === 401) {
      await res.body?.cancel().catch(() => {})
      res = await send(true)
    }
    if (!res.ok) throw await toApiError(res)
    return res
  }

  async listFiles(opts: ListFilesOptions = {}): Promise<DriveFileList> {
    const params = new URLSearchParams({
      q: buildListQuery(opts),
      fields: `nextPageToken,files(${FILE_FIELDS})`,
      pageSize: String(Math.min(Math.max(Math.trunc(opts.pageSize ?? 100), 1), 1000)),
      orderBy: opts.orderBy ?? 'modifiedTime desc',
      spaces: 'drive',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    })
    if (opts.pageToken) params.set('pageToken', opts.pageToken)
    const res = await this.request(`${this.apiBase}/files?${params}`, {
      signal: opts.signal ?? null,
    })
    const body = (await res.json()) as { files?: RawDriveFile[]; nextPageToken?: string }
    return {
      files: (body.files ?? []).map(toDriveFile),
      ...(body.nextPageToken ? { nextPageToken: body.nextPageToken } : {}),
    }
  }

  /** Walks every page, stopping after `maxPages` (default 20) as a safety net. */
  async *iterateFiles(
    opts: Omit<ListFilesOptions, 'pageToken'> & { maxPages?: number } = {},
  ): AsyncGenerator<DriveFile> {
    const maxPages = opts.maxPages ?? 20
    let pageToken: string | undefined
    for (let page = 0; page < maxPages; page++) {
      const list = await this.listFiles({ ...opts, pageToken })
      yield* list.files
      if (!list.nextPageToken) return
      pageToken = list.nextPageToken
    }
  }

  async getFile(fileId: string, signal?: AbortSignal): Promise<DriveFile> {
    const id = encodeURIComponent(assertDriveId(fileId))
    const params = new URLSearchParams({ fields: FILE_FIELDS, supportsAllDrives: 'true' })
    const res = await this.request(`${this.apiBase}/files/${id}?${params}`, {
      signal: signal ?? null,
    })
    return toDriveFile((await res.json()) as RawDriveFile)
  }

  /**
   * Downloads an office file, or exports a Google Docs / Sheets / Slides file
   * to docx / xlsx / pptx (or pdf), within `maxDownloadBytes`.
   */
  async downloadFile(fileId: string, opts: DownloadOptions = {}): Promise<DownloadedFile> {
    const meta = await this.getFile(fileId, opts.signal)
    const id = encodeURIComponent(assertDriveId(fileId))
    const signal = opts.signal ?? null

    const target = exportTargetFor(meta.mimeType, opts.exportFormat)
    if (target) {
      const params = new URLSearchParams({ mimeType: target.mimeType })
      const res = await this.request(`${this.apiBase}/files/${id}/export?${params}`, { signal })
      const bytes = await readBodyCapped(res, this.maxDownloadBytes)
      return {
        id: meta.id,
        name: withExtension(meta.name, target.extension),
        mimeType: target.mimeType,
        extension: target.extension,
        sourceMimeType: meta.mimeType,
        exported: true,
        bytes,
      }
    }

    const extension = officeExtensionForMime(meta.mimeType)
    if (!extension) {
      throw new DriveApiError(
        0,
        'unsupported_type',
        'This Drive file type cannot be opened in Onyou Office',
      )
    }
    if (meta.size !== undefined && meta.size > this.maxDownloadBytes) {
      throw new DriveApiError(
        0,
        'too_large',
        `File exceeds the ${this.maxDownloadBytes}-byte download limit`,
      )
    }
    const params = new URLSearchParams({ alt: 'media', supportsAllDrives: 'true' })
    const res = await this.request(`${this.apiBase}/files/${id}?${params}`, { signal })
    const bytes = await readBodyCapped(res, this.maxDownloadBytes)
    return {
      id: meta.id,
      name: meta.name,
      mimeType: meta.mimeType,
      extension,
      sourceMimeType: meta.mimeType,
      exported: false,
      bytes,
    }
  }

  /** Creates a file (POST) or replaces an existing file's content (PATCH) in one multipart request. */
  async uploadOrUpdateFile(opts: UploadOptions): Promise<DriveFile> {
    assertMimeType(opts.mimeType)
    const boundary = `onyou_${randomBytes(16).toString('hex')}`
    const updating = opts.fileId !== undefined
    const metadata: Record<string, unknown> = { name: opts.name, mimeType: opts.mimeType }
    if (!updating && opts.parents?.length)
      metadata.parents = opts.parents.map((p) => assertDriveId(p, 'folder id'))

    const params = new URLSearchParams({
      uploadType: 'multipart',
      fields: FILE_FIELDS,
      supportsAllDrives: 'true',
    })
    const url = updating
      ? `${this.uploadBase}/files/${encodeURIComponent(assertDriveId(opts.fileId as string))}?${params}`
      : `${this.uploadBase}/files?${params}`
    const body = buildMultipartBody(metadata, opts.mimeType, opts.data, boundary)
    const res = await this.request(url, {
      method: updating ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
      signal: opts.signal ?? null,
    })
    return toDriveFile((await res.json()) as RawDriveFile)
  }
}
