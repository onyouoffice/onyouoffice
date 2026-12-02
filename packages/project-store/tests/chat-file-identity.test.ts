import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { atomicWriteFile } from '../../electron-utils/src/atomic-write.js'
import { onOwnFileWrite } from '../../electron-utils/src/own-file-write.js'
import { ProjectStore, canonicalPathKey, readFileIdentity } from '../src/store.js'
import type { FileIdentity, ProjectIndex } from '../src/types.js'

let tmpDir: string
let docs: string
let unsubscribe: (() => void) | null = null

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'project-store-identity-'))
  docs = join(tmpDir, 'docs')
  mkdirSync(docs)
})

afterEach(() => {
  unsubscribe?.()
  unsubscribe = null
  rmSync(tmpDir, { recursive: true, force: true })
})

const say = (store: ProjectStore, projectId: string, chatId: string, text: string) => {
  store.appendChatMessage(projectId, chatId, { role: 'user', text })
  store.appendChatMessage(projectId, chatId, { role: 'assistant', text: `re: ${text}` })
}

/** The store as the app runs it: listening to the atomic writers' own-write notices. */
const appStore = () => {
  const store = new ProjectStore(tmpDir)
  unsubscribe = onOwnFileWrite((target, staged) => store.noteOwnFileWrite(target, staged))
  return store
}

const readIndex = (): ProjectIndex =>
  JSON.parse(readFileSync(join(tmpDir, 'projects', 'index.json'), 'utf8'))

/** Whether this file system reports a creation time at all (some Linux setups do not). */
const reportsBirthTime = (() => {
  const dir = mkdtempSync(join(tmpdir(), 'project-store-birth-'))
  try {
    const probe = join(dir, 'probe')
    writeFileSync(probe, '')
    return Boolean(readFileIdentity(probe)?.birth)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})()

describe.skipIf(!reportsBirthTime)(
  'chat identity across the app’s own saves (real file system)',
  () => {
    it('keeps the chat across atomic saves and a reopen in a later session', async () => {
      const doc = join(docs, 'report.docx')
      writeFileSync(doc, 'v0')
      const store = appStore()
      const { projectId, chatId } = store.resolveChatForFile(doc)
      say(store, projectId, chatId, 'summarize')

      await atomicWriteFile(doc, Buffer.from('v1'))
      await atomicWriteFile(doc, Buffer.from('v2'))

      // a later session: a fresh store, no listener needed to reopen
      const reopened = new ProjectStore(tmpDir).resolveChatForFile(doc)
      expect(reopened.chatId).toBe(chatId)
      expect(store.loadChat(projectId, chatId).map((m) => m.text)).toEqual([
        'summarize',
        're: summarize',
      ])
    })

    it('keeps the chat when the rename fails and the save writes in place', () => {
      const doc = join(docs, 'locked.docx')
      writeFileSync(doc, 'v0')
      const store = appStore()
      const { chatId } = store.resolveChatForFile(doc)
      // what atomicWriteFile does when the mount refuses the rename
      const staged = `${doc}.0123456789ab.tmp`
      writeFileSync(staged, 'v1')
      store.noteOwnFileWrite(doc, staged)
      writeFileSync(doc, 'v1')
      unlinkSync(staged)
      expect(store.resolveChatForFile(doc).chatId).toBe(chatId)
    })

    it('gives a different file created at the path outside the app a new chat', () => {
      const doc = join(docs, 'notes.docx')
      writeFileSync(doc, 'old document')
      const store = appStore()
      const old = store.resolveChatForFile(doc)
      say(store, old.projectId, old.chatId, 'private question')

      unlinkSync(doc)
      writeFileSync(doc, 'someone else’s document')

      const fresh = store.resolveChatForFile(doc)
      expect(fresh.chatId).not.toBe(old.chatId)
      expect(store.loadChat(fresh.projectId, fresh.chatId)).toEqual([])
      // nothing is deleted: the old transcript stays where it was, offered as the previous chat
      expect(existsSync(join(tmpDir, 'projects', 'default', 'chats', `${old.chatId}.jsonl`))).toBe(
        true,
      )
      expect(existsSync(join(tmpDir, 'projects', '.trash'))).toBe(false)
      expect(fresh.previousChatId).toBe(old.chatId)
      expect(store.loadChat(fresh.projectId, fresh.previousChatId!).map((m) => m.text)).toEqual([
        'private question',
        're: private question',
      ])
      // the newcomer keeps its own chat from now on, and the old one stays reachable
      const again = new ProjectStore(tmpDir).resolveChatForFile(doc)
      expect(again.chatId).toBe(fresh.chatId)
      expect(again.previousChatId).toBe(old.chatId)
    })

    it('gives a new chat to a file the app saves where a deleted one was remembered', async () => {
      const doc = join(docs, 'plan.docx')
      writeFileSync(doc, 'old')
      const store = appStore()
      const old = store.resolveChatForFile(doc)
      say(store, old.projectId, old.chatId, 'old talk')

      unlinkSync(doc)
      // Save As of an unsaved document onto the vacant path
      await atomicWriteFile(doc, Buffer.from('new document'))
      const unsaved = 'unsaved-1'
      say(store, 'default', unsaved, 'new talk')
      const bound = store.rebindChatToFile('default', unsaved, doc)

      expect(bound.chatId).not.toBe(old.chatId)
      expect(store.loadChat(bound.projectId, bound.chatId).map((m) => m.text)).toEqual([
        'new talk',
        're: new talk',
      ])
      expect(store.resolveChatForFile(doc).previousChatId).toBe(old.chatId)
    })

    it('keeps the chat when the file is renamed through the app', () => {
      const doc = join(docs, 'a.docx')
      const moved = join(docs, 'b.docx')
      writeFileSync(doc, 'content')
      const store = appStore()
      const { projectId, chatId } = store.resolveChatForFile(doc)
      say(store, projectId, chatId, 'before the rename')
      renameSync(doc, moved)
      store.fileRenamed(doc, moved)
      const after = store.resolveChatForFile(moved)
      expect(after.chatId).toBe(chatId)
      expect(after.previousChatId).toBeUndefined()
    })

    it('a set-aside conversation follows the file through an in-app rename', () => {
      const doc = join(docs, 'a.docx')
      const moved = join(docs, 'b.docx')
      writeFileSync(doc, 'first')
      const store = appStore()
      const old = store.resolveChatForFile(doc)
      say(store, old.projectId, old.chatId, 'first file')
      unlinkSync(doc)
      writeFileSync(doc, 'second')
      const fresh = store.resolveChatForFile(doc)
      renameSync(doc, moved)
      store.fileRenamed(doc, moved)
      const after = store.resolveChatForFile(moved)
      expect(after.chatId).toBe(fresh.chatId)
      expect(after.previousChatId).toBe(old.chatId)
      expect(store.resolveChatForFile(doc).previousChatId).toBeUndefined()
    })

    it('keeps the chat when the app moves the file across volumes (a copy)', () => {
      const doc = join(docs, 'a.docx')
      const moved = join(docs, 'copied.docx')
      writeFileSync(doc, 'content')
      const store = appStore()
      const { chatId } = store.resolveChatForFile(doc)
      // EXDEV fallback: copy, then remove the original, so the target is a new inode
      writeFileSync(moved, 'content')
      unlinkSync(doc)
      store.fileRenamed(doc, moved)
      expect(store.resolveChatForFile(moved).chatId).toBe(chatId)
    })

    it('lets an older index without identities adopt the file found at next open', () => {
      const doc = join(docs, 'legacy.docx')
      writeFileSync(doc, 'content')
      const store = new ProjectStore(tmpDir)
      const { chatId } = store.resolveChatForFile(doc)
      // what an older build wrote: the mapping only
      const index = readIndex()
      delete index.chatFileIdentity
      writeFileSync(join(tmpDir, 'projects', 'index.json'), JSON.stringify(index))

      expect(store.resolveChatForFile(doc).chatId).toBe(chatId)
      expect(readIndex().chatFileIdentity?.[canonicalPathKey(doc)]?.length).toBe(1)
      // from now on a replacement is recognized
      say(store, 'default', chatId, 'legacy talk')
      unlinkSync(doc)
      writeFileSync(doc, 'other')
      expect(store.resolveChatForFile(doc).chatId).not.toBe(chatId)
    })

    it('an older index without identities also keeps the chat across the first save', async () => {
      const doc = join(docs, 'legacy-save.docx')
      writeFileSync(doc, 'content')
      const store = appStore()
      const { chatId } = store.resolveChatForFile(doc)
      const index = readIndex()
      delete index.chatFileIdentity
      writeFileSync(join(tmpDir, 'projects', 'index.json'), JSON.stringify(index))

      await atomicWriteFile(doc, Buffer.from('saved'))
      expect(store.resolveChatForFile(doc).chatId).toBe(chatId)
    })

    it('removes the identity with the chat it belongs to', () => {
      const doc = join(docs, 'gone.docx')
      writeFileSync(doc, 'content')
      const store = new ProjectStore(tmpDir)
      const { projectId, chatId } = store.resolveChatForFile(doc)
      store.deleteChat(projectId, chatId)
      expect(readIndex().chatFileIdentity?.[canonicalPathKey(doc)]).toBeUndefined()
    })
  },
)

describe('chat identity on other file systems (injected stat)', () => {
  const disk = new Map<string, FileIdentity | null>()
  const storeOn = () => new ProjectStore(tmpDir, { fileIdentity: (path) => disk.get(path) ?? null })
  const doc = () => join(docs, 'file.docx')

  beforeEach(() => {
    disk.clear()
    writeFileSync(doc(), 'x')
  })

  it('the creation time decides', () => {
    const store = storeOn()
    disk.set(doc(), { birth: '100' })
    const { projectId, chatId } = store.resolveChatForFile(doc())
    say(store, projectId, chatId, 'hello')
    expect(store.resolveChatForFile(doc()).chatId).toBe(chatId)
    disk.set(doc(), { birth: '200' })
    const fresh = store.resolveChatForFile(doc())
    expect(fresh.chatId).not.toBe(chatId)
    expect(fresh.previousChatId).toBe(chatId)
  })

  it('nothing reported (some network mounts) or stat refused: the chat is kept', () => {
    const store = storeOn()
    disk.set(doc(), { birth: '100' })
    const { projectId, chatId } = store.resolveChatForFile(doc())
    say(store, projectId, chatId, 'hello')
    disk.set(doc(), {})
    expect(store.resolveChatForFile(doc()).chatId).toBe(chatId)
    // stat refused or nothing at the path
    disk.set(doc(), null)
    const kept = store.resolveChatForFile(doc())
    expect(kept.chatId).toBe(chatId)
    expect(kept.previousChatId).toBeUndefined()
  })

  it('an empty chat is not set aside, so two rewrites in a row keep the real conversation reachable', () => {
    const store = storeOn()
    disk.set(doc(), { birth: '100' })
    const old = store.resolveChatForFile(doc())
    say(store, old.projectId, old.chatId, 'the real conversation')
    disk.set(doc(), { birth: '200' })
    const fresh = store.resolveChatForFile(doc())
    // a sync client recreates the file again before anything is said in the new chat
    disk.set(doc(), { birth: '300' })
    const again = store.resolveChatForFile(doc())
    expect(again.chatId).toBe(fresh.chatId)
    expect(again.previousChatId).toBe(old.chatId)
  })

  it('deleting the new chat never hands the set-aside one back as the current chat', () => {
    const store = storeOn()
    disk.set(doc(), { birth: '100' })
    const old = store.resolveChatForFile(doc())
    say(store, old.projectId, old.chatId, 'old')
    disk.set(doc(), { birth: '200' })
    const fresh = store.resolveChatForFile(doc())
    say(store, fresh.projectId, fresh.chatId, 'new')
    store.deleteChat(fresh.projectId, fresh.chatId)
    const next = store.resolveChatForFile(doc())
    expect(next.chatId).not.toBe(old.chatId)
    expect(next.previousChatId).toBe(old.chatId)
  })

  it('the set-aside conversation moves with the file to another project', () => {
    const store = storeOn()
    disk.set(doc(), { birth: '100' })
    const old = store.resolveChatForFile(doc())
    say(store, old.projectId, old.chatId, 'old')
    disk.set(doc(), { birth: '200' })
    store.resolveChatForFile(doc())
    const project = store.createProject('Elsewhere')
    store.moveFileToProject(doc(), project.id)
    const moved = store.resolveChatForFile(doc())
    expect(moved.projectId).toBe(project.id)
    expect(moved.previousChatId).toBe(old.chatId)
    expect(store.loadChat(project.id, old.chatId).map((m) => m.text)).toEqual(['old', 're: old'])
  })

  it('NTFS carrying the old creation time over to the saved file keeps the chat', () => {
    const store = storeOn()
    const staged = `${doc()}.tmp`
    disk.set(doc(), { birth: '100' })
    const { chatId } = store.resolveChatForFile(doc())
    disk.set(staged, { birth: '500' })
    store.noteOwnFileWrite(doc(), staged)
    // file tunneling: the renamed file shows the replaced one's creation time
    disk.set(doc(), { birth: '100' })
    expect(store.resolveChatForFile(doc()).chatId).toBe(chatId)
  })

  it('a save over a file that was already replaced outside the app does not adopt it', () => {
    const store = storeOn()
    const staged = `${doc()}.tmp`
    disk.set(doc(), { birth: '100' })
    const { projectId, chatId } = store.resolveChatForFile(doc())
    say(store, projectId, chatId, 'hello')
    disk.set(doc(), { birth: '200' })
    disk.set(staged, { birth: '300' })
    store.noteOwnFileWrite(doc(), staged)
    disk.set(doc(), { birth: '300' })
    expect(store.resolveChatForFile(doc()).chatId).not.toBe(chatId)
  })
})
