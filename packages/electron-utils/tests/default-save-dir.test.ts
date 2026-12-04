import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_SAVE_DIR_CACHE_MS,
  clearDefaultSaveDirCache,
  configuredDefaultSaveDir,
  readDefaultSaveDirSetting,
  resolveDefaultSaveDir,
} from '../src/index'

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'genoffice-save-dir-'))
  clearDefaultSaveDirCache()
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(root, { recursive: true, force: true })
})

type PathName = 'userData' | 'documents' | 'home'

/** A fake Electron `app` whose getPath can be told to throw, counting calls. */
function fakeApp(paths: Partial<Record<PathName, string | Error>>) {
  const calls: PathName[] = []
  return {
    calls,
    getPath(name: PathName): string {
      calls.push(name)
      const value = paths[name]
      if (value instanceof Error) throw value
      if (value === undefined) throw new Error(`Failed to get '${name}' path`)
      return value
    },
  }
}

describe('readDefaultSaveDirSetting', () => {
  const settingsPath = () => join(root, 'app-settings.json')

  it('returns the configured absolute path', () => {
    writeFileSync(settingsPath(), JSON.stringify({ defaultSaveDir: '/some/where' }))
    expect(readDefaultSaveDirSetting(settingsPath())).toBe('/some/where')
  })

  it('returns null when the file is missing, corrupt, or the key is absent', () => {
    expect(readDefaultSaveDirSetting(settingsPath())).toBeNull()
    writeFileSync(settingsPath(), 'not json')
    expect(readDefaultSaveDirSetting(settingsPath())).toBeNull()
    writeFileSync(settingsPath(), JSON.stringify({ language: 'en' }))
    expect(readDefaultSaveDirSetting(settingsPath())).toBeNull()
  })

  it('rejects non-string and relative values', () => {
    writeFileSync(settingsPath(), JSON.stringify({ defaultSaveDir: 42 }))
    expect(readDefaultSaveDirSetting(settingsPath())).toBeNull()
    writeFileSync(settingsPath(), JSON.stringify({ defaultSaveDir: 'relative/dir' }))
    expect(readDefaultSaveDirSetting(settingsPath())).toBeNull()
  })
})

describe('resolveDefaultSaveDir', () => {
  it('uses the configured folder when it is usable (creating it on demand)', () => {
    const configured = join(root, 'custom', 'nested')
    const resolved = resolveDefaultSaveDir(configured, join(root, 'fallback'))
    expect(resolved).toBe(configured)
    expect(existsSync(configured)).toBe(true)
  })

  it('does not throw when the fallback lookup itself throws', () => {
    const missing = join(root, 'blocked-file')
    writeFileSync(missing, '')
    const refuse = (): string => {
      throw new Error('getPath refused')
    }
    expect(() => resolveDefaultSaveDir(null, refuse)).not.toThrow()
    // an unusable configured folder is what a failing save then reports
    expect(resolveDefaultSaveDir(missing, refuse)).toBe(missing)
  })

  it('creates and returns the fallback when nothing is configured', () => {
    const fallback = join(root, 'Documents', 'onyouoffice')
    expect(resolveDefaultSaveDir(null, fallback)).toBe(fallback)
    expect(existsSync(fallback)).toBe(true)
  })

  it('degrades to the fallback when the configured folder is not writable', () => {
    const readOnly = join(root, 'read-only')
    mkdirSync(readOnly)
    chmodSync(readOnly, 0o500)
    const fallback = join(root, 'fallback')
    try {
      expect(resolveDefaultSaveDir(readOnly, fallback)).toBe(fallback)
    } finally {
      chmodSync(readOnly, 0o700)
    }
  })

  it('never throws: tries each fallback, then returns the last one', () => {
    const blocker = join(root, 'blocker')
    writeFileSync(blocker, 'x')
    const second = join(root, 'second')
    expect(resolveDefaultSaveDir(null, [join(blocker, 'a'), second])).toBe(second)
    const alsoBlocked = join(blocker, 'b')
    expect(() => resolveDefaultSaveDir(null, [join(blocker, 'a'), alsoBlocked])).not.toThrow()
    expect(resolveDefaultSaveDir(null, [join(blocker, 'a'), alsoBlocked])).toBe(alsoBlocked)
    expect(resolveDefaultSaveDir(null, blocker)).toBe(blocker)
  })
})

describe('configuredDefaultSaveDir', () => {
  it('reads the setting from userData/app-settings.json and honors it', () => {
    const userData = join(root, 'userData')
    const documents = join(root, 'Documents')
    mkdirSync(userData, { recursive: true })
    const custom = join(root, 'my-files')
    writeFileSync(join(userData, 'app-settings.json'), JSON.stringify({ defaultSaveDir: custom }))
    const app = {
      getPath: (name: 'userData' | 'documents' | 'home') =>
        name === 'userData' ? userData : documents,
    }
    expect(configuredDefaultSaveDir(app)).toBe(custom)
  })

  it('uses the configured folder without looking up Documents, home or userData again', () => {
    const custom = join(root, 'my-files')
    writeFileSync(join(root, 'app-settings.json'), JSON.stringify({ defaultSaveDir: custom }))
    const app = fakeApp({ userData: root, documents: join(root, 'Documents'), home: root })

    expect(configuredDefaultSaveDir(app)).toBe(custom)
    expect(existsSync(custom)).toBe(true)
    // the settings file is the only lookup: the fallbacks are never computed
    expect(app.calls).toEqual(['userData'])
  })

  it('looks the fallbacks up once the configured folder is unusable', () => {
    const blocker = join(root, 'blocker')
    writeFileSync(blocker, 'x')
    writeFileSync(
      join(root, 'app-settings.json'),
      JSON.stringify({ defaultSaveDir: join(blocker, 'sub') }),
    )
    const documents = join(root, 'Documents')
    const app = fakeApp({ userData: root, documents, home: root })

    expect(configuredDefaultSaveDir(app)).toBe(join(documents, 'onyouoffice'))
    expect(app.calls).toEqual(['userData', 'documents', 'home', 'userData'])
  })

  it('falls back to <Documents>/onyouoffice without a setting', () => {
    const userData = join(root, 'userData')
    const documents = join(root, 'Documents')
    mkdirSync(userData, { recursive: true })
    const app = {
      getPath: (name: 'userData' | 'documents' | 'home') =>
        name === 'userData' ? userData : documents,
    }
    expect(configuredDefaultSaveDir(app)).toBe(join(documents, 'onyouoffice'))
    expect(existsSync(join(documents, 'onyouoffice'))).toBe(true)
  })
})

describe('configuredDefaultSaveDir when the OS cannot name a folder', () => {
  it('falls back to <home>/onyouoffice when getPath("documents") throws', () => {
    const userData = join(root, 'userData')
    const home = join(root, 'home')
    mkdirSync(userData, { recursive: true })
    const app = fakeApp({ userData, home, documents: new Error("Failed to get 'documents' path") })
    expect(configuredDefaultSaveDir(app)).toBe(join(home, 'onyouoffice'))
    expect(existsSync(join(home, 'onyouoffice'))).toBe(true)
  })

  it('falls back to <userData>/Documents when home is unusable too', () => {
    const userData = join(root, 'userData')
    mkdirSync(userData, { recursive: true })
    const blocker = join(root, 'home-is-a-file')
    writeFileSync(blocker, 'x')
    const app = fakeApp({ userData, home: blocker, documents: new Error('no documents') })
    expect(configuredDefaultSaveDir(app)).toBe(join(userData, 'Documents'))
  })

  it('still honours a configured folder when Documents is missing', () => {
    const userData = join(root, 'userData')
    mkdirSync(userData, { recursive: true })
    const custom = join(root, 'custom')
    writeFileSync(join(userData, 'app-settings.json'), JSON.stringify({ defaultSaveDir: custom }))
    const app = fakeApp({
      userData,
      home: join(root, 'home'),
      documents: new Error('no documents'),
    })
    expect(configuredDefaultSaveDir(app)).toBe(custom)
  })

  it('never throws even when every folder is unusable', () => {
    const blocker = join(root, 'blocker')
    writeFileSync(blocker, 'x')
    const app = fakeApp({
      userData: join(blocker, 'ud'),
      home: join(blocker, 'home'),
      documents: new Error('no documents'),
    })
    expect(() => configuredDefaultSaveDir(app)).not.toThrow()
    expect(configuredDefaultSaveDir(app)).toBe(join(blocker, 'ud', 'Documents'))
  })
})

describe('configuredDefaultSaveDir cache', () => {
  const setup = () => {
    const userData = join(root, 'userData')
    const documents = join(root, 'Documents')
    mkdirSync(userData, { recursive: true })
    return { userData, documents, app: fakeApp({ userData, documents, home: join(root, 'home') }) }
  }

  it('reuses the resolved folder for a while instead of probing it on every call', () => {
    vi.useFakeTimers()
    const { documents, app } = setup()
    const expected = join(documents, 'onyouoffice')
    expect(configuredDefaultSaveDir(app)).toBe(expected)
    const documentsLookups = () => app.calls.filter((n) => n === 'documents').length
    expect(documentsLookups()).toBe(1)
    for (let i = 0; i < 20; i++) expect(configuredDefaultSaveDir(app)).toBe(expected)
    expect(documentsLookups()).toBe(1)
    vi.advanceTimersByTime(DEFAULT_SAVE_DIR_CACHE_MS + 1)
    expect(configuredDefaultSaveDir(app)).toBe(expected)
    expect(documentsLookups()).toBe(2)
  })

  it('sees a changed setting at once', () => {
    vi.useFakeTimers()
    const { userData, documents, app } = setup()
    expect(configuredDefaultSaveDir(app)).toBe(join(documents, 'onyouoffice'))
    const custom = join(root, 'picked')
    writeFileSync(join(userData, 'app-settings.json'), JSON.stringify({ defaultSaveDir: custom }))
    expect(configuredDefaultSaveDir(app)).toBe(custom)
  })

  it('recreates a cached folder that was deleted meanwhile', () => {
    vi.useFakeTimers()
    const { documents, app } = setup()
    const expected = join(documents, 'onyouoffice')
    expect(configuredDefaultSaveDir(app)).toBe(expected)
    rmSync(expected, { recursive: true, force: true })
    expect(configuredDefaultSaveDir(app)).toBe(expected)
    expect(existsSync(expected)).toBe(true)
  })
})
