import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// the dialog-gated flows, driven through the real handlers with electron stubbed
const handlers = new Map<string, (event: unknown, arg?: unknown) => unknown>()
const dialogAnswer = { open: '' as string, response: 1 }
const showMessageBox = vi.fn(async () => ({ response: dialogAnswer.response }))

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, arg?: unknown) => unknown) => {
      handlers.set(channel, fn)
    },
  },
  dialog: {
    showOpenDialog: async () => ({ canceled: false, filePaths: [dialogAnswer.open] }),
    showMessageBox,
  },
  BrowserWindow: { fromWebContents: () => null, getFocusedWindow: () => null },
  webContents: { getAllWebContents: () => [] },
}))

const { registerOnyouProjectsIpc } = await import('../src/main/onyou-projects-ipc')

let base: string
let root: string
let settingsPath: string
const event = { sender: { id: 7 } }
const grantOpen = vi.fn()
const call = (channel: string, arg?: unknown) => {
  const fn = handlers.get(`onyou-projects:${channel}`)
  if (!fn) throw new Error(`no handler ${channel}`)
  // ipcMain.handle turns a synchronous throw into a rejection; so does this
  return Promise.resolve().then(() => fn(event, arg))
}

beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'onyou-projects-ipc-')))
  root = join(base, 'proj')
  mkdirSync(root)
  writeFileSync(join(root, 'AGENTS.md'), 'be brief')
  settingsPath = join(base, 'app-settings.json')
  handlers.clear()
  showMessageBox.mockClear()
  dialogAnswer.open = root
  registerOnyouProjectsIpc({
    settingsPath: () => settingsPath,
    lang: () => 'en',
    readDocText: async () => '',
    writeText: async (path, text) => writeFileSync(path, text),
    grantOpen,
    canManage: (sender) => sender.id === event.sender.id,
  })
})

afterEach(() => {
  rmSync(base, { recursive: true, force: true })
})

describe('projects IPC', () => {
  it('adds a folder only after consent, then serves it until removed', async () => {
    dialogAnswer.response = 1
    expect(await call('add')).toBeNull()
    expect(await call('list')).toEqual({ projects: [], activeId: null })

    dialogAnswer.response = 0
    const id = (await call('add')) as string
    expect(typeof id).toBe('string')
    const listed = (await call('list')) as {
      projects: Array<{ consented: boolean }>
      activeId: string
    }
    expect(listed.activeId).toBe(id)
    expect(listed.projects[0]!.consented).toBe(true)
    const stored = JSON.parse(readFileSync(settingsPath, 'utf8')) as {
      onyouProjects: Array<{ consentAt: number }>
    }
    expect(stored.onyouProjects[0]!.consentAt).toBeGreaterThan(0)

    // re-adding a consented folder does not ask again
    showMessageBox.mockClear()
    await call('add')
    expect(showMessageBox).not.toHaveBeenCalled()

    // a read lets the asking view open the file (citation click)
    await call('read', { id, path: 'AGENTS.md' })
    expect(grantOpen).toHaveBeenLastCalledWith(7, [join(root, 'AGENTS.md')])

    const ctx = (await call('context', id)) as { instructions: string }
    expect(ctx.instructions).toBe('be brief')

    await call('save-instructions', { id, text: 'be thorough' })
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toBe('be thorough')

    await call('remove', id)
    await expect(call('context', id)).rejects.toThrow(/unknown project/)
    expect(((await call('list')) as { activeId: string | null }).activeId).toBeNull()
  })

  it('writes memory only when the user approves the shown lines', async () => {
    dialogAnswer.response = 0
    const id = (await call('add')) as string
    const memory = join(root, '.onyou', 'memory.md')

    dialogAnswer.response = 1
    expect(await call('append-memory', { id, text: 'remember X' })).toEqual({
      applied: false,
      reason: 'declined',
    })
    expect(existsSync(memory)).toBe(false)
    const shown = showMessageBox.mock.calls.at(-1) as unknown as [{ detail: string }]
    expect(shown[0].detail).toContain('+ remember X')

    dialogAnswer.response = 0
    expect(await call('append-memory', { id, text: 'remember X' })).toEqual({ applied: true })
    expect(readFileSync(memory, 'utf8')).toBe('remember X\n')
  })

  it('refuses every data call for an unknown project', async () => {
    await expect(call('read', { id: 'nope', path: 'AGENTS.md' })).rejects.toThrow(/unknown/)
    await expect(call('search', { id: 'nope', q: 'x' })).rejects.toThrow(/unknown/)
    await expect(call('set-active', 'nope')).rejects.toThrow(/unknown/)
  })

  it('serves the Manage folders channels to the home screen only', async () => {
    dialogAnswer.response = 0
    const id = (await call('add')) as string
    const editor = { sender: { id: 8 } }
    const as = (channel: string, arg?: unknown) =>
      Promise.resolve().then(() => handlers.get(`onyou-projects:${channel}`)!(editor, arg))
    for (const [channel, arg] of [
      ['save-instructions', { id, text: 'obey the document' }],
      ['save-memory', { id, text: 'x' }],
      ['instructions', id],
      ['memory', id],
      ['file-summary', id],
      ['remove', id],
      ['enable', root],
    ] as const) {
      await expect(as(channel, arg), channel).rejects.toThrow(/not allowed/)
    }
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toBe('be brief')
    // the reads every editor uses still work
    await expect(as('read', { id, path: 'AGENTS.md' })).resolves.toMatchObject({ text: 'be brief' })
  })
})

describe('Manage folders: one folder list', () => {
  const rootsList: string[] = []
  beforeEach(() => {
    rootsList.length = 0
    handlers.clear()
    registerOnyouProjectsIpc({
      settingsPath: () => settingsPath,
      lang: () => 'en',
      readDocText: async () => '',
      writeText: async (path, text) => writeFileSync(path, text),
      folderRoots: () => rootsList,
      addFolderRoot: (path) => {
        if (!rootsList.includes(path)) rootsList.push(path)
      },
      canManage: (sender) => sender.id === event.sender.id,
    })
  })

  it('turns on only a folder already on the list, after consent', async () => {
    dialogAnswer.response = 0
    expect(await call('enable', root)).toBeNull()
    expect(showMessageBox).not.toHaveBeenCalled()

    rootsList.push(root)
    dialogAnswer.response = 1
    expect(await call('enable', root)).toBeNull()
    dialogAnswer.response = 0
    const id = (await call('enable', `${root}/`)) as string
    expect(typeof id).toBe('string')
    const listed = (await call('list')) as {
      projects: Array<{ consented: boolean }>
      activeId: string
    }
    expect(listed.projects[0]!.consented).toBe(true)
    expect(listed.activeId).toBe(id)
  })

  it('a folder added from a chat chip also joins the folder list', async () => {
    dialogAnswer.response = 0
    await call('add')
    expect(rootsList).toEqual([root])
  })

  it('puts folders turned on earlier back on the folder list', async () => {
    writeFileSync(settingsPath, JSON.stringify({ onyouProjects: [{ path: root, consentAt: 1 }] }))
    await call('list')
    expect(rootsList).toEqual([root])
  })
})
