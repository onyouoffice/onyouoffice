import { EventEmitter } from 'node:events'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))

import {
  createCloudDriveHandlers,
  cloudStorageMountId,
  createSafeStorageTokenStore,
  discoverMountedCloudDrives,
  ENCRYPTION_UNAVAILABLE_MESSAGE,
  fromMainFrame,
  GOOGLE_TOKEN_FILE,
  isAllowedGoogleAuthUrl,
  MAX_UPLOAD_BYTES,
  normalizeClientId,
  resolveImportTarget,
  sanitizeImportName,
  writeNewFileAtomic,
  type CloudDriveIpcDeps,
  type SafeStorageLike,
} from '../src/main/cloud-drive-ipc'
import { describeExtraRoot, displayNameForExtraRoot } from '../src/main/folder-roots'

const tokens = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresAt: Date.now() + 3_600_000,
  scope: 'https://www.googleapis.com/auth/drive.file',
  tokenType: 'Bearer',
}

function fakeSafeStorage(available = true): SafeStorageLike & { available: boolean } {
  const s = {
    available,
    isEncryptionAvailable: () => s.available,
    encryptString: (plain: string) => Buffer.from(`enc:${Buffer.from(plain).toString('base64')}`),
    decryptString: (buf: Buffer) => {
      const text = buf.toString()
      if (!text.startsWith('enc:')) throw new Error('bad ciphertext')
      return Buffer.from(text.slice(4), 'base64').toString()
    },
  }
  return s
}

function fakeEvent(opts: { subframe?: boolean } = {}) {
  const sender = Object.assign(new EventEmitter(), {
    mainFrame: { id: 'main' },
    isDestroyed: () => false,
  })
  return {
    sender,
    senderFrame: opts.subframe ? { id: 'child' } : sender.mainFrame,
  } as unknown as Parameters<typeof fromMainFrame>[0]
}

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cloud-drive-ipc-'))
})
afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('safeStorage token store', () => {
  it('round-trips encrypted tokens and never writes plaintext', async () => {
    const file = join(dir, GOOGLE_TOKEN_FILE)
    const store = createSafeStorageTokenStore(file, fakeSafeStorage())
    await store.save(tokens)
    const raw = readFileSync(file, 'utf8')
    expect(raw).not.toContain('refresh-1')
    expect(raw).not.toContain('access-1')
    expect(await store.load()).toEqual(tokens)
    await store.clear()
    expect(existsSync(file)).toBe(false)
    await store.clear() // clearing twice is fine
  })

  it('fails closed when encryption is unavailable', async () => {
    const file = join(dir, GOOGLE_TOKEN_FILE)
    const store = createSafeStorageTokenStore(file, fakeSafeStorage(false))
    await expect(store.save(tokens)).rejects.toThrow(ENCRYPTION_UNAVAILABLE_MESSAGE)
    expect(existsSync(file)).toBe(false)
    expect(readdirSync(dir)).toEqual([])
    expect(await store.load()).toBeNull()
  })

  it('loads null for a corrupt or foreign file', async () => {
    const file = join(dir, GOOGLE_TOKEN_FILE)
    writeFileSync(file, '{"accessToken":"plain"}')
    expect(await createSafeStorageTokenStore(file, fakeSafeStorage()).load()).toBeNull()
  })
})

describe('OAuth browser URL check', () => {
  it('allows only https://accounts.google.com without port or credentials', () => {
    expect(isAllowedGoogleAuthUrl('https://accounts.google.com/o/oauth2/v2/auth?x=1')).toBe(true)
    for (const bad of [
      'http://accounts.google.com/o/oauth2/v2/auth',
      'https://accounts.google.com:8443/o/oauth2/v2/auth',
      'https://user:pw@accounts.google.com/',
      'https://accounts.google.com.evil.test/',
      'https://evil.test/?accounts.google.com',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'not a url',
    ]) {
      expect(isAllowedGoogleAuthUrl(bad), bad).toBe(false)
    }
  })
})

describe('client id', () => {
  it('trims, clears on empty, and rejects junk', () => {
    expect(normalizeClientId('  abc.apps.googleusercontent.com ')).toBe(
      'abc.apps.googleusercontent.com',
    )
    expect(normalizeClientId('   ')).toBe('')
    expect(normalizeClientId('has space')).toBeNull()
    expect(normalizeClientId(42)).toBeNull()
    expect(normalizeClientId('x'.repeat(300))).toBeNull()
  })
})

describe('import file name', () => {
  it('strips separators, traversal and control characters, keeping the real extension', () => {
    expect(sanitizeImportName('../../etc/passwd', 'docx')).toBe('etc_passwd.docx')
    expect(sanitizeImportName('..', 'docx')).toBe('Untitled.docx')
    expect(sanitizeImportName('a\u0000b\u202ec\\d/e:f', 'xlsx')).toBe('abc_d_e_f.xlsx')
    expect(sanitizeImportName('Report.exe', 'pdf')).toBe('Report.exe.pdf')
    expect(sanitizeImportName('Q3 plan.docx', 'docx')).toBe('Q3 plan.docx')
    expect(sanitizeImportName('CON', 'docx')).toBe('_CON.docx')
    expect(sanitizeImportName('   ', 'pptx')).toBe('Untitled.pptx')
    for (const name of ['../x', 'a/../../b', '..\\..\\c']) {
      const out = sanitizeImportName(name, 'docx')
      expect(out).not.toMatch(/[/\\]/)
      expect(out.includes('..')).toBe(false)
    }
  })
})

describe('import target', () => {
  it('accepts a root or a folder inside one, and nothing else', async () => {
    const root = join(dir, 'root')
    const inside = join(root, 'sub')
    const outside = join(dir, 'outside')
    mkdirSync(inside, { recursive: true })
    mkdirSync(outside)
    expect(await resolveImportTarget(root, [root])).toBeTruthy()
    expect(await resolveImportTarget(inside, [root])).toBeTruthy()
    expect(await resolveImportTarget(outside, [root])).toBeNull()
    expect(await resolveImportTarget(join(root, '..', 'outside'), [root])).toBeNull()
    expect(await resolveImportTarget(join(root, 'missing'), [root])).toBeNull()
    expect(await resolveImportTarget(42, [root])).toBeNull()
    writeFileSync(join(root, 'file.txt'), 'x')
    expect(await resolveImportTarget(join(root, 'file.txt'), [root])).toBeNull()
  })

  it('rejects a symlink inside a root that points out of it', async () => {
    const root = join(dir, 'root')
    const outside = join(dir, 'outside')
    mkdirSync(root)
    mkdirSync(outside)
    symlinkSync(outside, join(root, 'escape'))
    expect(await resolveImportTarget(join(root, 'escape'), [root])).toBeNull()
  })

  it('never writes through a symlink that occupies the name', async () => {
    const outside = join(dir, 'outside.docx')
    writeFileSync(outside, 'theirs')
    const target = join(dir, 'in')
    mkdirSync(target)
    symlinkSync(outside, join(target, 'a.docx'))
    const written = await writeNewFileAtomic(target, 'a.docx', new Uint8Array([5]))
    expect(written).toBe(join(target, 'a (2).docx'))
    expect(readFileSync(outside, 'utf8')).toBe('theirs')
  })

  it('writes atomically without replacing an existing file', async () => {
    writeFileSync(join(dir, 'a.docx'), 'old')
    const first = await writeNewFileAtomic(dir, 'a.docx', new Uint8Array([1, 2]))
    expect(first).toBe(join(dir, 'a (2).docx'))
    expect(readFileSync(join(dir, 'a.docx'), 'utf8')).toBe('old')
    expect([...readFileSync(first)]).toEqual([1, 2])
    expect(readdirSync(dir).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })
})

describe('cloud drive handlers', () => {
  function deps(over: Partial<CloudDriveIpcDeps> = {}): CloudDriveIpcDeps & {
    added: string[]
  } {
    const added: string[] = []
    const root = join(dir, 'root')
    mkdirSync(root, { recursive: true })
    return {
      added,
      userDataDir: () => join(dir, 'userData'),
      safeStorage: fakeSafeStorage(),
      folderRoots: () => [root, ...added],
      addFolderRoot: (path) => void added.push(path),
      openExternal: vi.fn(),
      env: {},
      detectICloud: async () => ({ available: false, path: null, label: 'iCloud Drive' }),
      // an empty home: discovery never looks at the real one
      homeDir: () => join(dir, 'empty-home'),
      platform: 'darwin',
      ...over,
    }
  }

  it('rejects every channel from a subframe', async () => {
    const h = createCloudDriveHandlers(deps())
    const sub = fakeEvent({ subframe: true })
    for (const key of [
      'status',
      'addICloudFolder',
      'setGoogleClientId',
      'connectGoogle',
      'disconnectGoogle',
      'listGoogleFiles',
      'importGoogleFile',
      'addMountedDrive',
    ] as const) {
      await expect(h[key](sub), key).rejects.toThrow(/main frame/)
    }
  })

  it('rejects a window that is not Home', async () => {
    const h = createCloudDriveHandlers(deps({ canManage: () => false }))
    await expect(h.status(fakeEvent())).rejects.toThrow(/Home/)
  })

  it('detects iCloud Drive and adds it once through the folder helper', async () => {
    const icloud = join(dir, 'Library', 'Mobile Documents', 'com~apple~CloudDocs')
    mkdirSync(icloud, { recursive: true })
    const d = deps({
      detectICloud: async () => ({ available: true, path: icloud, label: 'iCloud Drive' }),
    })
    const h = createCloudDriveHandlers(d)
    expect(await h.status(fakeEvent())).toMatchObject({
      icloud: { available: true, path: icloud, added: false },
    })
    expect(await h.addICloudFolder(fakeEvent())).toEqual({ ok: true, path: icloud, added: true })
    expect(d.added).toEqual([icloud])
    expect(await h.addICloudFolder(fakeEvent())).toEqual({ ok: true, path: icloud, added: false })
    expect(d.added).toEqual([icloud])
    expect(await h.status(fakeEvent())).toMatchObject({ icloud: { added: true } })
  })

  it('reports iCloud Drive as unavailable off macOS', async () => {
    const { detectICloudDrive } = await import('@genoffice/agent-core/cloud-drive')
    expect((await detectICloudDrive({ platform: 'linux' })).available).toBe(false)
    const h = createCloudDriveHandlers(deps())
    expect(await h.addICloudFolder(fakeEvent())).toMatchObject({ ok: false })
  })

  it('saves and clears the client id, and reads one from the environment', async () => {
    const h = createCloudDriveHandlers(deps())
    expect((await h.status(fakeEvent())) as { google: object }).toMatchObject({
      google: { configured: false, connected: false, encryptionAvailable: true },
    })
    expect(await h.setGoogleClientId(fakeEvent(), ' id-1.apps.googleusercontent.com ')).toEqual({
      ok: true,
    })
    expect(await h.status(fakeEvent())).toMatchObject({
      google: { configured: true, clientId: 'id-1.apps.googleusercontent.com' },
    })
    expect(await h.setGoogleClientId(fakeEvent(), 'bad id')).toMatchObject({ ok: false })
    expect(await h.setGoogleClientId(fakeEvent(), '')).toEqual({ ok: true })
    expect(await h.status(fakeEvent())).toMatchObject({ google: { configured: false } })

    const envH = createCloudDriveHandlers(deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' } }))
    expect(await envH.status(fakeEvent())).toMatchObject({
      google: { configured: true, clientId: 'env-id', fromEnv: true },
    })
  })

  it('refuses to start sign-in when encryption is unavailable, before any browser opens', async () => {
    const d = deps({
      safeStorage: fakeSafeStorage(false),
      env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' },
    })
    const h = createCloudDriveHandlers(d)
    expect(await h.connectGoogle(fakeEvent())).toEqual({
      ok: false,
      message: ENCRYPTION_UNAVAILABLE_MESSAGE,
    })
    expect(d.openExternal).not.toHaveBeenCalled()
    expect(await h.status(fakeEvent())).toMatchObject({
      google: { encryptionAvailable: false, connected: false },
    })
  })

  it('opens only the Google consent page during sign-in, and cancels on quit', async () => {
    const opened: string[] = []
    const d = deps({
      env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' },
      openExternal: (url) => void opened.push(url),
    })
    const h = createCloudDriveHandlers(d)
    const pending = h.connectGoogle(fakeEvent())
    for (let i = 0; i < 50 && opened.length === 0; i++) await new Promise((r) => setTimeout(r, 10))
    expect(opened).toHaveLength(1)
    const url = new URL(opened[0]!)
    expect(url.origin).toBe('https://accounts.google.com')
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.file')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(await h.connectGoogle(fakeEvent())).toMatchObject({ ok: false })
    h.abortAll()
    expect(await pending).toMatchObject({ ok: false })
  })

  it('sends the environment client secret with the short client id variable', async () => {
    const opened: string[] = []
    const bodies: string[] = []
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      bodies.push(String(init?.body ?? ''))
      return Response.json({
        access_token: 'a',
        refresh_token: 'r',
        expires_in: 3600,
        scope: 'https://www.googleapis.com/auth/drive.file',
        token_type: 'Bearer',
      })
    })
    const h = createCloudDriveHandlers(
      deps({
        env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id', ONYOU_GOOGLE_OAUTH_CLIENT_SECRET: 'desk-secret' },
        fetch,
        openExternal: (url) => void opened.push(url),
      }),
    )
    const pending = h.connectGoogle(fakeEvent())
    for (let i = 0; i < 50 && opened.length === 0; i++) await new Promise((r) => setTimeout(r, 10))
    const auth = new URL(opened[0]!)
    const callback = new URL(auth.searchParams.get('redirect_uri')!)
    callback.searchParams.set('code', 'the-code')
    callback.searchParams.set('state', auth.searchParams.get('state')!)
    await globalThis.fetch(callback).then((r) => r.text())
    expect(await pending).toEqual({ ok: true })
    expect(new URLSearchParams(bodies[0]).get('client_secret')).toBe('desk-secret')
    expect(await h.status(fakeEvent())).toMatchObject({ google: { connected: true } })
  })

  it('refuses an import target outside the folder list before contacting Drive', async () => {
    const outside = join(dir, 'outside')
    mkdirSync(outside)
    const fetch = vi.fn()
    const store = createSafeStorageTokenStore(
      join(dir, 'userData', GOOGLE_TOKEN_FILE),
      fakeSafeStorage(),
    )
    await store.save(tokens)
    const h = createCloudDriveHandlers(deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, fetch }))
    for (const targetFolder of [outside, join(dir, 'root', '..', 'outside'), '/', 7]) {
      expect(await h.importGoogleFile(fakeEvent(), { fileId: 'abc', targetFolder })).toEqual({
        ok: false,
        message: 'Choose a folder from your folder list',
      })
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('imports a Drive file into a listed folder under a safe, unclobbered name', async () => {
    const root = join(dir, 'root')
    const store = createSafeStorageTokenStore(
      join(dir, 'userData', GOOGLE_TOKEN_FILE),
      fakeSafeStorage(),
    )
    await store.save(tokens)
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'etc_passwd.docx'), 'mine')
    const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    const fetch = vi.fn(async (url: string) => {
      if (url.includes('alt=media')) return new Response(new Uint8Array([7, 8, 9]))
      return Response.json({ id: 'abc', name: '../../etc/passwd.docx', mimeType: docx, size: '3' })
    })
    const h = createCloudDriveHandlers(deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, fetch }))
    const res = (await h.importGoogleFile(fakeEvent(), { fileId: 'abc', targetFolder: root })) as {
      ok: boolean
      localPath: string
    }
    expect(res.ok).toBe(true)
    expect(res.localPath).toBe(join(realpathSync(root), 'etc_passwd (2).docx'))
    expect(res.localPath).not.toContain('..')
    expect([...readFileSync(res.localPath)]).toEqual([7, 8, 9])
    expect(readFileSync(join(root, 'etc_passwd.docx'), 'utf8')).toBe('mine')
    const auth = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Headers
    expect(auth.get('Authorization')).toBe('Bearer access-1')
  })

  it('re-checks the target after the download and refuses a folder swapped for a symlink', async () => {
    const root = join(dir, 'root')
    const target = join(root, 'drop')
    const outside = join(dir, 'outside')
    mkdirSync(target, { recursive: true })
    mkdirSync(outside)
    await createSafeStorageTokenStore(
      join(dir, 'userData', GOOGLE_TOKEN_FILE),
      fakeSafeStorage(),
    ).save(tokens)
    const docx = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    const fetch = vi.fn(async (url: string) => {
      if (url.includes('alt=media')) {
        // the swap lands while the bytes are on their way
        rmSync(target, { recursive: true })
        symlinkSync(outside, target)
        return new Response(new Uint8Array([1]))
      }
      return Response.json({ id: 'abc', name: 'x.docx', mimeType: docx, size: '1' })
    })
    const h = createCloudDriveHandlers(deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, fetch }))
    expect(await h.importGoogleFile(fakeEvent(), { fileId: 'abc', targetFolder: target })).toEqual({
      ok: false,
      message: 'Choose a folder from your folder list',
    })
    expect(readdirSync(outside)).toEqual([])
  })

  it('upload: guarded, signed-in first, cancellable, size-capped, then uploads', async () => {
    const pick = vi.fn(async (): Promise<string | null> => null)
    const sub = createCloudDriveHandlers(deps({ pickUploadFile: pick }))
    await expect(sub.uploadGoogleFile(fakeEvent({ subframe: true }))).rejects.toThrow(/main frame/)
    await expect(
      createCloudDriveHandlers(
        deps({ pickUploadFile: pick, canManage: () => false }),
      ).uploadGoogleFile(fakeEvent()),
    ).rejects.toThrow(/Home/)

    // not signed in: no dialog
    const signedOut = createCloudDriveHandlers(
      deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, pickUploadFile: pick }),
    )
    expect(await signedOut.uploadGoogleFile(fakeEvent())).toMatchObject({ ok: false })
    expect(pick).not.toHaveBeenCalled()

    await createSafeStorageTokenStore(
      join(dir, 'userData', GOOGLE_TOKEN_FILE),
      fakeSafeStorage(),
    ).save(tokens)
    const calls: { url: string; init?: RequestInit }[] = []
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init })
      return Response.json({ id: 'new-id', name: 'notes.docx', mimeType: 'x/y' })
    })
    const h = createCloudDriveHandlers(
      deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, pickUploadFile: pick, fetch }),
    )
    expect(await h.uploadGoogleFile(fakeEvent())).toEqual({ ok: false, cancelled: true })

    const big = join(dir, 'big.bin')
    writeFileSync(big, '')
    truncateSync(big, MAX_UPLOAD_BYTES + 1)
    pick.mockResolvedValueOnce(big)
    expect(await h.uploadGoogleFile(fakeEvent())).toMatchObject({
      ok: false,
      message: /larger than/,
    })
    expect(fetch).not.toHaveBeenCalled()

    const file = join(dir, 'notes.docx')
    writeFileSync(file, 'doc-bytes')
    pick.mockResolvedValueOnce(file)
    expect(await h.uploadGoogleFile(fakeEvent())).toEqual({
      ok: true,
      id: 'new-id',
      name: 'notes.docx',
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toContain('/upload/drive/v3/files?uploadType=multipart')
    expect(calls[0]!.init?.method).toBe('POST')
  })

  it('disconnect clears the stored tokens', async () => {
    const file = join(dir, 'userData', GOOGLE_TOKEN_FILE)
    await createSafeStorageTokenStore(file, fakeSafeStorage()).save(tokens)
    const fetch = vi.fn(async () => new Response('', { status: 200 }))
    const h = createCloudDriveHandlers(deps({ env: { ONYOU_GOOGLE_CLIENT_ID: 'env-id' }, fetch }))
    expect(await h.status(fakeEvent())).toMatchObject({ google: { connected: true } })
    expect(await h.disconnectGoogle(fakeEvent())).toEqual({ ok: true })
    expect(existsSync(file)).toBe(false)
    expect(await h.status(fakeEvent())).toMatchObject({ google: { connected: false } })
  })
})

describe('synced cloud folders', () => {
  const EMAIL = 'user@example.com'
  let home: string
  let icloudPath: string
  let myDrive: string
  let oneDrive: string
  let dropbox: string
  const icloud = async () => ({ available: true, path: icloudPath, label: 'iCloud Drive' as const })

  beforeEach(() => {
    home = join(dir, 'home')
    const storage = join(home, 'Library', 'CloudStorage')
    icloudPath = join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs')
    myDrive = join(storage, `GoogleDrive-${EMAIL}`, 'My Drive')
    oneDrive = join(storage, `OneDrive-Personal`)
    dropbox = join(storage, 'Dropbox')
    for (const d of [icloudPath, myDrive, oneDrive, dropbox, join(storage, 'SomethingElse')])
      mkdirSync(d, { recursive: true })
    writeFileSync(join(storage, 'Dropbox-stray-file'), '')
  })

  function deps(over: Partial<CloudDriveIpcDeps> = {}): CloudDriveIpcDeps & { added: string[] } {
    const added: string[] = []
    const root = join(dir, 'root')
    mkdirSync(root, { recursive: true })
    return {
      added,
      userDataDir: () => join(dir, 'userData'),
      safeStorage: fakeSafeStorage(),
      folderRoots: () => [root, ...added],
      addFolderRoot: (path) => void added.push(path),
      openExternal: vi.fn(),
      env: {},
      detectICloud: icloud,
      homeDir: () => home,
      platform: 'darwin',
      ...over,
    }
  }

  it('finds iCloud Drive, Google Drive (My Drive), OneDrive and Dropbox on macOS', async () => {
    const mounts = await discoverMountedCloudDrives({
      platform: 'darwin',
      homeDir: () => home,
      detectICloud: icloud,
    })
    expect(mounts).toEqual([
      {
        id: 'icloud',
        provider: 'icloud',
        label: 'iCloud Drive',
        subtitle: 'Local cloud folder',
        path: icloudPath,
        added: false,
      },
      {
        id: cloudStorageMountId('dropbox', 'Dropbox'),
        provider: 'dropbox',
        label: 'Dropbox',
        subtitle: 'Local cloud folder',
        path: dropbox,
        added: false,
      },
      {
        id: cloudStorageMountId('google-drive', `GoogleDrive-${EMAIL}`),
        provider: 'google-drive',
        label: 'Google Drive',
        subtitle: 'Local cloud folder · My Drive',
        path: myDrive,
        added: false,
      },
      {
        id: cloudStorageMountId('onedrive', 'OneDrive-Personal'),
        provider: 'onedrive',
        label: 'OneDrive',
        subtitle: 'Local cloud folder',
        path: oneDrive,
        added: false,
      },
    ])
    for (const m of mounts) {
      expect(m.id).not.toContain('@')
      expect(m.id).not.toMatch(/example|GoogleDrive/)
      expect(m.id).toMatch(/^(icloud|cloudstorage:[a-z-]+:[0-9a-f]{12})$/)
      expect(m.label).not.toMatch(/@|example/)
      expect(m.subtitle).not.toMatch(/@|example/)
    }
  })

  it('finds the localized Drive root, or falls back to the account folder', async () => {
    const storage = join(home, 'Library', 'CloudStorage')
    rmSync(join(storage, `GoogleDrive-${EMAIL}`), { recursive: true })
    mkdirSync(join(storage, 'GoogleDrive-a@example.com', '내 드라이브'), { recursive: true })
    mkdirSync(join(storage, 'GoogleDrive-b@example.com'), { recursive: true })
    const google = (
      await discoverMountedCloudDrives({ platform: 'darwin', homeDir: () => home })
    ).filter((m) => m.provider === 'google-drive')
    expect(google.map((m) => [m.path, m.subtitle, m.label])).toEqual([
      [
        join(storage, 'GoogleDrive-a@example.com', '내 드라이브'),
        'Local cloud folder · My Drive',
        'Google Drive',
      ],
      [join(storage, 'GoogleDrive-b@example.com'), 'Local cloud folder', 'Google Drive'],
    ])
  })

  it('returns nothing for a missing CloudStorage folder or another platform', async () => {
    const empty = join(dir, 'nobody')
    mkdirSync(empty)
    expect(await discoverMountedCloudDrives({ platform: 'darwin', homeDir: () => empty })).toEqual(
      [],
    )
    expect(
      await discoverMountedCloudDrives({
        platform: 'linux',
        homeDir: () => home,
        detectICloud: icloud,
      }),
    ).toEqual([])
  })

  it('finds Windows folders, deduplicated by resolved path', async () => {
    const win = join(dir, 'winhome')
    for (const d of ['Google Drive', 'OneDrive', 'Dropbox', 'iCloudDrive'])
      mkdirSync(join(win, d), { recursive: true })
    const mounts = await discoverMountedCloudDrives({
      platform: 'win32',
      homeDir: () => win,
      env: { OneDrive: join(win, 'OneDrive') + '/' },
    })
    expect(mounts.map((m) => [m.provider, m.label, m.path])).toEqual([
      ['google-drive', 'Google Drive', join(win, 'Google Drive')],
      ['onedrive', 'OneDrive', join(win, 'OneDrive') + '/'],
      ['dropbox', 'Dropbox', join(win, 'Dropbox')],
      ['icloud', 'iCloud Drive', join(win, 'iCloudDrive')],
    ])
    expect(mounts.every((m) => m.subtitle === 'Local cloud folder')).toBe(true)
  })

  it('marks a folder already on the list as added, trailing slash or not', async () => {
    const mounts = await discoverMountedCloudDrives({
      platform: 'darwin',
      homeDir: () => home,
      detectICloud: icloud,
      folderRoots: () => [`${dropbox}/`, myDrive],
    })
    expect(
      mounts
        .filter((m) => m.added)
        .map((m) => m.provider)
        .sort(),
    ).toEqual(['dropbox', 'google-drive'])
  })

  it('status lists the mounts', async () => {
    const h = createCloudDriveHandlers(deps())
    const status = (await h.status(fakeEvent())) as { mounts: { id: string }[] }
    expect(status.mounts.map((m) => m.id)).toContain(
      cloudStorageMountId('google-drive', `GoogleDrive-${EMAIL}`),
    )
  })

  it('adds a mount by id, looked up again in main', async () => {
    const d = deps()
    const h = createCloudDriveHandlers(d)
    const id = cloudStorageMountId('google-drive', `GoogleDrive-${EMAIL}`)
    expect(await h.addMountedDrive(fakeEvent(), id)).toEqual({
      ok: true,
      path: realpathSync(myDrive),
      added: true,
    })
    expect(d.added).toEqual([realpathSync(myDrive)])
    expect(d.folderRoots()).toContain(realpathSync(myDrive))
    const status = (await h.status(fakeEvent())) as { mounts: { id: string; added: boolean }[] }
    expect(status.mounts.find((m) => m.id === id)?.added).toBe(true)
    // a second click does not add it twice
    expect(await h.addMountedDrive(fakeEvent(), id)).toEqual({
      ok: true,
      path: realpathSync(myDrive),
      added: false,
    })
    expect(d.added).toEqual([realpathSync(myDrive)])
  })

  it('refuses unknown ids, raw paths and junk without adding anything', async () => {
    const d = deps()
    const h = createCloudDriveHandlers(d)
    for (const bad of [
      'nope',
      'cloudstorage:Evil',
      myDrive,
      '/etc',
      '',
      '   ',
      7,
      null,
      { id: 'icloud' },
    ]) {
      expect(await h.addMountedDrive(fakeEvent(), bad), String(bad)).toMatchObject({ ok: false })
    }
    expect(d.added).toEqual([])
  })

  it('refuses a mount whose folder went away', async () => {
    const d = deps()
    const h = createCloudDriveHandlers(d)
    rmSync(dropbox, { recursive: true })
    expect(
      await h.addMountedDrive(fakeEvent(), cloudStorageMountId('dropbox', 'Dropbox')),
    ).toMatchObject({
      ok: false,
    })
    expect(d.added).toEqual([])
  })

  it('rejects subframes and windows that are not Home', async () => {
    const d = deps()
    await expect(
      createCloudDriveHandlers(d).addMountedDrive(fakeEvent({ subframe: true }), 'icloud'),
    ).rejects.toThrow(/main frame/)
    await expect(
      createCloudDriveHandlers({ ...d, canManage: () => false }).addMountedDrive(
        fakeEvent(),
        'icloud',
      ),
    ).rejects.toThrow(/Home/)
    expect(d.added).toEqual([])
  })

  it('leaves out a CloudStorage entry symlinked outside CloudStorage', async () => {
    const storage = join(home, 'Library', 'CloudStorage')
    const outside = join(dir, 'outside')
    mkdirSync(join(outside, 'My Drive'), { recursive: true })
    symlinkSync(outside, join(storage, 'GoogleDrive-evil@example.com'))
    symlinkSync(outside, join(storage, 'OneDrive-Evil'))
    const mounts = await discoverMountedCloudDrives({ platform: 'darwin', homeDir: () => home })
    expect(mounts.map((m) => m.path)).toEqual([icloudPath, dropbox, myDrive, oneDrive])
    const h = createCloudDriveHandlers(deps())
    for (const [provider, name] of [
      ['google-drive', 'GoogleDrive-evil@example.com'],
      ['onedrive', 'OneDrive-Evil'],
    ] as const) {
      expect(
        await h.addMountedDrive(fakeEvent(), cloudStorageMountId(provider, name)),
      ).toMatchObject({ ok: false })
    }
  })

  it('does not follow a My Drive child symlinked out of its account folder', async () => {
    const storage = join(home, 'Library', 'CloudStorage')
    const entry = join(storage, 'GoogleDrive-c@example.com')
    const outside = join(dir, 'outside')
    mkdirSync(entry, { recursive: true })
    mkdirSync(outside)
    symlinkSync(outside, join(entry, 'My Drive'))
    const mount = (
      await discoverMountedCloudDrives({ platform: 'darwin', homeDir: () => home })
    ).find((m) => m.id === cloudStorageMountId('google-drive', 'GoogleDrive-c@example.com'))
    // the account folder itself is still offered, never the escaping child
    expect(mount).toMatchObject({ path: entry, subtitle: 'Local cloud folder' })
  })

  it('refuses a mount swapped for an escaping symlink before it is added', async () => {
    const d = deps()
    const h = createCloudDriveHandlers(d)
    const outside = join(dir, 'outside')
    mkdirSync(outside)
    rmSync(dropbox, { recursive: true })
    symlinkSync(outside, dropbox)
    expect(
      await h.addMountedDrive(fakeEvent(), cloudStorageMountId('dropbox', 'Dropbox')),
    ).toMatchObject({ ok: false })
    expect(d.added).toEqual([])
  })

  it('leaves out an iCloud folder that resolves outside Mobile Documents', async () => {
    const outside = join(dir, 'outside')
    mkdirSync(outside)
    const mounts = await discoverMountedCloudDrives({
      platform: 'darwin',
      homeDir: () => home,
      detectICloud: async () => ({ available: true, path: outside, label: 'iCloud Drive' }),
    })
    expect(mounts.find((m) => m.provider === 'icloud')).toBeUndefined()
  })

  it('finds nothing when CloudStorage or Mobile Documents lead out of home', async () => {
    const other = join(dir, 'other-home')
    const outside = join(dir, 'outside')
    mkdirSync(join(other, 'Library'), { recursive: true })
    mkdirSync(join(outside, 'Dropbox'), { recursive: true })
    mkdirSync(join(outside, 'com~apple~CloudDocs'), { recursive: true })
    symlinkSync(outside, join(other, 'Library', 'CloudStorage'))
    symlinkSync(outside, join(other, 'Library', 'Mobile Documents'))
    expect(await discoverMountedCloudDrives({ platform: 'darwin', homeDir: () => other })).toEqual(
      [],
    )
  })

  it('does not treat a trailing backslash as a separator on POSIX', async () => {
    const mounts = await discoverMountedCloudDrives({
      platform: 'darwin',
      homeDir: () => home,
      folderRoots: () => [`${dropbox}\\`],
    })
    expect(mounts.find((m) => m.provider === 'dropbox')?.added).toBe(false)
  })

  it('leaves out a Windows folder symlinked outside the home folder', async () => {
    const win = join(dir, 'winhome')
    const outside = join(dir, 'outside')
    mkdirSync(join(win, 'Dropbox'), { recursive: true })
    mkdirSync(outside)
    symlinkSync(outside, join(win, 'OneDrive'))
    const mounts = await discoverMountedCloudDrives({ platform: 'win32', homeDir: () => win })
    expect(mounts.map((m) => m.provider)).toEqual(['dropbox'])
  })
})

describe('folder root display names', () => {
  const storage = '/Users/emma/Library/CloudStorage'
  it('shows synced cloud folders under their drive name, never the account', () => {
    for (const [path, name] of [
      [`${storage}/GoogleDrive-user@example.com`, 'Google Drive'],
      [`${storage}/GoogleDrive-user@example.com/`, 'Google Drive'],
      [`${storage}/GoogleDrive-user@example.com/My Drive`, 'Google Drive'],
      [`${storage}/GoogleDrive-user@example.com/내 드라이브`, 'Google Drive'],
      [`${storage}/OneDrive-Personal`, 'OneDrive'],
      [`${storage}/Dropbox`, 'Dropbox'],
      ['/Users/emma/Library/Mobile Documents/com~apple~CloudDocs', 'iCloud Drive'],
      ['C:\\Users\\emma\\iCloudDrive', 'iCloud Drive'],
    ]) {
      expect(displayNameForExtraRoot(path!), path).toBe(name)
    }
  })

  it('keeps the folder name for everything else', () => {
    expect(displayNameForExtraRoot('/Users/emma/Projects')).toBe('Projects')
    expect(displayNameForExtraRoot(`${storage}/GoogleDrive-user@example.com/My Drive/Work`)).toBe(
      'Work',
    )
    expect(displayNameForExtraRoot(`${storage}/OneDrive-Personal/My Drive`)).toBe('My Drive')
    expect(displayNameForExtraRoot('/Users/emma/My Drive')).toBe('My Drive')
    expect(displayNameForExtraRoot('/')).toBe('/')
  })

  it('describeExtraRoot uses the display name', () => {
    const drive = join(dir, 'Library', 'CloudStorage', 'GoogleDrive-user@example.com', 'My Drive')
    const plain = join(dir, 'Notes')
    mkdirSync(drive, { recursive: true })
    mkdirSync(plain)
    expect(describeExtraRoot(drive)).toMatchObject({
      path: drive,
      name: 'Google Drive',
      readable: true,
    })
    expect(describeExtraRoot(join(dir, 'Library', 'CloudStorage', 'Dropbox')).name).toBe('Dropbox')
    expect(describeExtraRoot(plain).name).toBe('Notes')
  })
})
