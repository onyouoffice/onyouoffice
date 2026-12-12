import { describe, expect, it, vi } from 'vitest'
import {
  buildListQuery,
  buildMultipartBody,
  DriveApiError,
  escapeDriveQueryValue,
  exportTargetFor,
  GOOGLE_WORKSPACE_MIME,
  GoogleDriveClient,
  MAX_DOWNLOAD_BYTES,
  OFFICE_MIME_TYPES,
  readBodyCapped,
} from '../../src/cloud-drive'
import { guardNetwork, json, mockFetch } from './helpers'

guardNetwork()

const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

function client(
  handler: Parameters<typeof mockFetch>[0],
  extra: { maxDownloadBytes?: number } = {},
) {
  const m = mockFetch(handler)
  const getAccessToken = vi.fn(async (opts?: { forceRefresh?: boolean }) =>
    opts?.forceRefresh ? 'token-2' : 'token-1',
  )
  return {
    drive: new GoogleDriveClient({ getAccessToken, fetch: m.fetch, ...extra }),
    ...m,
    getAccessToken,
  }
}

function chunkedBody(chunks: Uint8Array[], onCancel?: () => void): ReadableStream<Uint8Array> {
  let i = 0
  return new ReadableStream<Uint8Array>({
    pull(ctrl) {
      if (i < chunks.length) ctrl.enqueue(chunks[i++])
      else ctrl.close()
    },
    cancel() {
      onCancel?.()
    },
  })
}

function auth(init: RequestInit): string | null {
  return new Headers(init.headers).get('authorization')
}

describe('Drive query building', () => {
  it('escapes backslashes before quotes', () => {
    expect(escapeDriveQueryValue("a'b")).toBe("a\\'b")
    expect(escapeDriveQueryValue('a\\b')).toBe('a\\\\b')
    expect(escapeDriveQueryValue("\\'")).toBe("\\\\\\'")
  })

  it('keeps an injected clause inside the name literal', () => {
    const q = buildListQuery({ nameContains: "x' or name contains '" })
    expect(q).toContain("name contains 'x\\' or name contains \\''")
    // Every quote that is not escaped belongs to the query's own literals.
    const bare = q.replace(/\\\\/g, '').replace(/\\'/g, '').match(/'/g) ?? []
    expect(bare.length % 2).toBe(0)
    expect(q.startsWith('trashed = false and (')).toBe(true)
  })

  it('cannot break out with a trailing backslash', () => {
    const q = buildListQuery({ nameContains: "report\\' or trashed = true or '" })
    expect(q).toContain("name contains 'report\\\\\\' or trashed = true or \\''")
  })

  it('lists office and Workspace types, and can leave Workspace out', () => {
    const q = buildListQuery()
    for (const mime of [
      ...Object.values(OFFICE_MIME_TYPES),
      ...Object.values(GOOGLE_WORKSPACE_MIME),
    ]) {
      expect(q).toContain(`mimeType = '${mime}'`)
    }
    expect(buildListQuery({ includeWorkspace: false })).not.toContain('google-apps')
  })

  it('validates folder ids', () => {
    expect(buildListQuery({ folderId: 'folder_A-1' })).toContain("'folder_A-1' in parents")
    expect(() => buildListQuery({ folderId: "x' in parents or '" })).toThrow(DriveApiError)
  })
})

describe('listFiles', () => {
  it('sends the query, fields and token, and parses files', async () => {
    const { drive, calls } = client(() =>
      json({
        nextPageToken: 'page-2',
        files: [
          {
            id: 'f1',
            name: 'Plan.docx',
            mimeType: OFFICE_MIME_TYPES.docx,
            size: '1234',
            modifiedTime: '2026-12-01T00:00:00Z',
          },
          { id: 'f2', name: 'Budget', mimeType: GOOGLE_WORKSPACE_MIME.spreadsheet },
        ],
      }),
    )
    const list = await drive.listFiles({ nameContains: 'Pl', pageSize: 5000, pageToken: 'page-1' })
    expect(list.nextPageToken).toBe('page-2')
    expect(list.files[0]).toMatchObject({ id: 'f1', size: 1234, isWorkspace: false })
    expect(list.files[1]).toMatchObject({ id: 'f2', isWorkspace: true })
    expect(list.files[1].size).toBeUndefined()

    const url = new URL(calls[0].url)
    expect(url.origin + url.pathname).toBe(`${API}/files`)
    expect(url.searchParams.get('q')).toBe(buildListQuery({ nameContains: 'Pl' }))
    expect(url.searchParams.get('pageSize')).toBe('1000')
    expect(url.searchParams.get('pageToken')).toBe('page-1')
    expect(url.searchParams.get('fields')).toContain('nextPageToken')
    expect(auth(calls[0].init)).toBe('Bearer token-1')
  })

  it('iterates over every page', async () => {
    const { drive, calls } = client((url) => {
      const token = new URL(url).searchParams.get('pageToken')
      return token === 'p2'
        ? json({ files: [{ id: 'c', name: 'c.pdf', mimeType: OFFICE_MIME_TYPES.pdf }] })
        : json({
            nextPageToken: 'p2',
            files: [{ id: 'a', name: 'a.pdf', mimeType: OFFICE_MIME_TYPES.pdf }],
          })
    })
    const ids: string[] = []
    for await (const f of drive.iterateFiles()) ids.push(f.id)
    expect(ids).toEqual(['a', 'c'])
    expect(calls).toHaveLength(2)
  })

  it('refreshes once on 401 and retries', async () => {
    let n = 0
    const { drive, calls, getAccessToken } = client(() =>
      ++n === 1 ? json({ error: {} }, 401) : json({ files: [] }),
    )
    await drive.listFiles()
    expect(calls).toHaveLength(2)
    expect(getAccessToken).toHaveBeenLastCalledWith({ forceRefresh: true })
    expect(auth(calls[1].init)).toBe('Bearer token-2')
  })

  it('surfaces API errors with status and reason but no token', async () => {
    const { drive } = client(() =>
      json({ error: { errors: [{ reason: 'rateLimitExceeded' }] } }, 403),
    )
    const err = (await drive.listFiles().catch((e: unknown) => e)) as DriveApiError
    expect(err).toBeInstanceOf(DriveApiError)
    expect(err.status).toBe(403)
    expect(err.reason).toBe('rateLimitExceeded')
    expect(err.message).not.toContain('token-1')
  })
})

describe('downloadFile', () => {
  it('maps Google Docs to a DOCX export', () => {
    expect(exportTargetFor(GOOGLE_WORKSPACE_MIME.document)).toEqual({
      extension: 'docx',
      mimeType: OFFICE_MIME_TYPES.docx,
    })
    expect(exportTargetFor(GOOGLE_WORKSPACE_MIME.spreadsheet)?.extension).toBe('xlsx')
    expect(exportTargetFor(GOOGLE_WORKSPACE_MIME.presentation)?.extension).toBe('pptx')
    expect(exportTargetFor(GOOGLE_WORKSPACE_MIME.document, 'pdf')).toEqual({
      extension: 'pdf',
      mimeType: 'application/pdf',
    })
    expect(exportTargetFor(OFFICE_MIME_TYPES.docx)).toBeNull()
  })

  it('exports a Google Doc as .docx', async () => {
    const { drive, calls } = client((url) =>
      url.includes('/export?')
        ? new Response(new Uint8Array([80, 75, 3, 4]))
        : json({ id: 'doc1', name: 'Minutes', mimeType: GOOGLE_WORKSPACE_MIME.document }),
    )
    const file = await drive.downloadFile('doc1')
    expect(file).toMatchObject({
      id: 'doc1',
      name: 'Minutes.docx',
      extension: 'docx',
      mimeType: OFFICE_MIME_TYPES.docx,
      sourceMimeType: GOOGLE_WORKSPACE_MIME.document,
      exported: true,
    })
    expect([...file.bytes]).toEqual([80, 75, 3, 4])
    const exportUrl = new URL(calls[1].url)
    expect(exportUrl.pathname).toBe('/drive/v3/files/doc1/export')
    expect(exportUrl.searchParams.get('mimeType')).toBe(OFFICE_MIME_TYPES.docx)
  })

  it('exports as PDF on request', async () => {
    const { drive, calls } = client((url) =>
      url.includes('/export?')
        ? new Response('pdf')
        : json({ id: 's1', name: 'Deck', mimeType: GOOGLE_WORKSPACE_MIME.presentation }),
    )
    const file = await drive.downloadFile('s1', { exportFormat: 'pdf' })
    expect(file.name).toBe('Deck.pdf')
    expect(new URL(calls[1].url).searchParams.get('mimeType')).toBe('application/pdf')
  })

  it('downloads a native file with alt=media', async () => {
    const { drive, calls } = client((url) =>
      url.includes('alt=media')
        ? new Response(new Uint8Array([1, 2, 3]))
        : json({ id: 'x1', name: 'Sheet.xlsx', mimeType: OFFICE_MIME_TYPES.xlsx, size: '3' }),
    )
    const file = await drive.downloadFile('x1')
    expect(file).toMatchObject({ name: 'Sheet.xlsx', extension: 'xlsx', exported: false })
    expect([...file.bytes]).toEqual([1, 2, 3])
    expect(new URL(calls[1].url).pathname).toBe('/drive/v3/files/x1')
  })

  it('refuses unsupported types', async () => {
    const { drive, calls } = client(() =>
      json({ id: 'i1', name: 'photo.png', mimeType: 'image/png' }),
    )
    await expect(drive.downloadFile('i1')).rejects.toMatchObject({ reason: 'unsupported_type' })
    expect(calls).toHaveLength(1)
  })

  it('rejects invalid file ids before any request', async () => {
    const { drive, calls } = client(() => json({}))
    await expect(drive.downloadFile('../about?x=1')).rejects.toMatchObject({ reason: 'invalid_id' })
    expect(calls).toHaveLength(0)
  })

  it('refuses a file whose declared size is over the cap', async () => {
    const { drive, calls } = client(
      () => json({ id: 'big', name: 'big.pdf', mimeType: 'application/pdf', size: '11' }),
      {
        maxDownloadBytes: 10,
      },
    )
    await expect(drive.downloadFile('big')).rejects.toMatchObject({ reason: 'too_large' })
    expect(calls).toHaveLength(1)
  })

  it('stops a streamed export at the byte cap without Content-Length', async () => {
    let cancelled = false
    const body = chunkedBody(
      [new Uint8Array(4), new Uint8Array(4), new Uint8Array(4), new Uint8Array(4)],
      () => {
        cancelled = true
      },
    )
    const { drive } = client(
      (url) =>
        url.includes('/export?')
          ? new Response(body)
          : json({ id: 'd', name: 'Long', mimeType: GOOGLE_WORKSPACE_MIME.document }),
      { maxDownloadBytes: 10 },
    )
    await expect(drive.downloadFile('d')).rejects.toMatchObject({ reason: 'too_large' })
    expect(cancelled).toBe(true)
  })

  it('stops early on an oversized Content-Length', async () => {
    const res = new Response('0123456789AB', { headers: { 'Content-Length': '12' } })
    await expect(readBodyCapped(res, 10)).rejects.toMatchObject({ reason: 'too_large' })
  })

  it('accepts a body exactly at the cap', async () => {
    const bytes = await readBodyCapped(
      new Response(chunkedBody([new Uint8Array(6), new Uint8Array(4)])),
      10,
    )
    expect(bytes.byteLength).toBe(10)
  })
})

describe('uploadOrUpdateFile', () => {
  function parseMultipart(init: RequestInit) {
    const type = new Headers(init.headers).get('content-type') as string
    const boundary = /boundary=(.+)$/.exec(type)?.[1] as string
    const raw = Buffer.from(init.body as Uint8Array)
    const sep = Buffer.from(`--${boundary}\r\n`)
    const first = raw.indexOf(sep)
    const second = raw.indexOf(sep, first + sep.length)
    const metaPart = raw.subarray(first + sep.length, second).toString('utf8')
    const metadata = JSON.parse(metaPart.split('\r\n\r\n')[1].trim())
    const mediaPart = raw.subarray(second + sep.length)
    const headerEnd = mediaPart.indexOf('\r\n\r\n')
    const mediaHeaders = mediaPart.subarray(0, headerEnd).toString('utf8')
    const closing = Buffer.from(`\r\n--${boundary}--\r\n`)
    expect(mediaPart.subarray(mediaPart.length - closing.length).equals(closing)).toBe(true)
    const media = mediaPart.subarray(headerEnd + 4, mediaPart.length - closing.length)
    return { type, metadata, mediaHeaders, media }
  }

  const payload = new Uint8Array([0, 255, 13, 10, 45, 45, 80, 75])

  it('creates a file with POST and a byte-exact multipart body', async () => {
    const { drive, calls } = client(() =>
      json({ id: 'new1', name: 'Report.docx', mimeType: OFFICE_MIME_TYPES.docx }),
    )
    const file = await drive.uploadOrUpdateFile({
      name: 'Report.docx',
      mimeType: OFFICE_MIME_TYPES.docx,
      data: payload,
      parents: ['folder1'],
    })
    expect(file.id).toBe('new1')
    const url = new URL(calls[0].url)
    expect(url.origin + url.pathname).toBe(`${UPLOAD}/files`)
    expect(url.searchParams.get('uploadType')).toBe('multipart')
    expect(calls[0].init.method).toBe('POST')
    const parts = parseMultipart(calls[0].init)
    expect(parts.type).toMatch(/^multipart\/related; boundary=/)
    expect(parts.metadata).toEqual({
      name: 'Report.docx',
      mimeType: OFFICE_MIME_TYPES.docx,
      parents: ['folder1'],
    })
    expect(parts.mediaHeaders).toBe(`Content-Type: ${OFFICE_MIME_TYPES.docx}`)
    expect([...parts.media]).toEqual([...payload])
  })

  it('updates an existing file with PATCH and no parents', async () => {
    const { drive, calls } = client(() =>
      json({ id: 'f9', name: 'Report.docx', mimeType: OFFICE_MIME_TYPES.docx }),
    )
    await drive.uploadOrUpdateFile({
      fileId: 'f9',
      name: 'Report.docx',
      mimeType: OFFICE_MIME_TYPES.docx,
      data: payload,
      parents: ['ignored'],
    })
    expect(calls[0].init.method).toBe('PATCH')
    expect(new URL(calls[0].url).pathname).toBe('/upload/drive/v3/files/f9')
    const parts = parseMultipart(calls[0].init)
    expect(parts.metadata).not.toHaveProperty('parents')
    expect([...parts.media]).toEqual([...payload])
  })

  it('rejects invalid ids before uploading', async () => {
    const { drive, calls } = client(() => json({}))
    await expect(
      drive.uploadOrUpdateFile({
        fileId: 'a/b',
        name: 'x',
        mimeType: 'application/pdf',
        data: payload,
      }),
    ).rejects.toMatchObject({ reason: 'invalid_id' })
    await expect(
      drive.uploadOrUpdateFile({
        name: 'x',
        mimeType: 'application/pdf',
        data: payload,
        parents: ["p' or '"],
      }),
    ).rejects.toMatchObject({ reason: 'invalid_id' })
    expect(calls).toHaveLength(0)
  })

  it('builds the multipart body as bytes', () => {
    const body = buildMultipartBody({ name: 'n' }, 'application/pdf', new Uint8Array([200]), 'b')
    expect(body).toBeInstanceOf(Uint8Array)
    expect(Buffer.from(body).toString('latin1')).toBe(
      '--b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"n"}\r\n--b\r\nContent-Type: application/pdf\r\n\r\nÈ\r\n--b--\r\n',
    )
  })
})

describe('hardening', () => {
  it('rejects MIME types that could inject multipart headers', async () => {
    const { drive, calls } = client(() => json({}))
    const bad = [
      'application/pdf\r\nX-Injected: 1',
      'application/pdf\nX: 1',
      'text/plain\r',
      'application/pdf; charset=utf-8',
      'application',
      '',
      'a/b c',
    ]
    for (const mimeType of bad) {
      await expect(
        drive.uploadOrUpdateFile({ name: 'x', mimeType, data: new Uint8Array(1) }),
      ).rejects.toMatchObject({
        reason: 'invalid_mime_type',
      })
      expect(() => buildMultipartBody({}, mimeType, new Uint8Array(1), 'b')).toThrow(DriveApiError)
    }
    expect(calls).toHaveLength(0)
    expect(() =>
      buildMultipartBody({}, OFFICE_MIME_TYPES.pptx, new Uint8Array(1), 'b'),
    ).not.toThrow()
  })

  it('refuses download limits that are not finite, not positive or above the ceiling', async () => {
    expect(MAX_DOWNLOAD_BYTES).toBe(50 * 1024 * 1024)
    const getAccessToken = async () => 't'
    for (const maxDownloadBytes of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      0,
      -1,
      MAX_DOWNLOAD_BYTES + 1,
    ]) {
      expect(() => new GoogleDriveClient({ getAccessToken, maxDownloadBytes })).toThrow(RangeError)
      await expect(readBodyCapped(new Response('x'), maxDownloadBytes)).rejects.toThrow(RangeError)
    }
    expect(new GoogleDriveClient({ getAccessToken }).maxDownloadBytes).toBe(MAX_DOWNLOAD_BYTES)
    expect(
      new GoogleDriveClient({ getAccessToken, maxDownloadBytes: MAX_DOWNLOAD_BYTES })
        .maxDownloadBytes,
    ).toBe(MAX_DOWNLOAD_BYTES)
  })
})
