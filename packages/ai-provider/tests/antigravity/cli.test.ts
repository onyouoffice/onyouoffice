import { EventEmitter } from 'node:events'
import { readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  AGY_MIN_VERSION,
  ANTIGRAVITY_BILLING_ENV_VARS,
  ANTIGRAVITY_ISOLATED_SETTINGS,
  ANTIGRAVITY_REVIEW_PERMISSION,
  antigravityChildEnv,
  antigravityLaunchArgs,
  antigravityLoginArgs,
  antigravityLogoutArgs,
  compareVersions,
  createIsolatedAgyDir,
  killProcessTree,
  locateAgy,
  mcpConfigPath,
  parseAgyVersion,
  resolveAgyCliPath,
  writeMcpConfig,
} from '../../src/antigravity/cli'
import { isAntigravityError } from '../../src/antigravity/errors'
import { fakeAgyBinary } from './fake-agy'

const posix = process.platform !== 'win32'

describe('antigravityChildEnv', () => {
  it('removes all eight billing variables, case-insensitively, and keeps the rest', () => {
    expect(ANTIGRAVITY_BILLING_ENV_VARS).toHaveLength(8)
    const base: NodeJS.ProcessEnv = { HOME: '/home/x', PATH: '/usr/bin', KEEP_ME: '1' }
    for (const name of ANTIGRAVITY_BILLING_ENV_VARS) base[name] = 'secret'
    base.google_api_key = 'lower'
    base.Gemini_Api_Key = 'mixed'
    const env = antigravityChildEnv(base, '/opt/agy/bin/agy', 'darwin')
    for (const key of Object.keys(env)) {
      expect(ANTIGRAVITY_BILLING_ENV_VARS as readonly string[]).not.toContain(key.toUpperCase())
    }
    expect(env.KEEP_ME).toBe('1')
    expect(env.PATH).toBe('/opt/agy/bin:/usr/bin')
    expect(base.GEMINI_API_KEY).toBe('secret') // input untouched
  })
})

describe('launch arguments', () => {
  it('is a fixed list with the isolated gemini dir', () => {
    expect(
      antigravityLaunchArgs({ geminiDir: '/t/g', processPerSession: true, sandbox: true }),
    ).toEqual([
      'acp',
      '--process-per-session',
      '--sandbox',
      '--disable-telemetry',
      '--include-default-customizations=false',
      '--gemini-dir',
      '/t/g',
    ])
    expect(antigravityLaunchArgs({ geminiDir: '/t/g' })).toEqual([
      'acp',
      '--disable-telemetry',
      '--include-default-customizations=false',
      '--gemini-dir',
      '/t/g',
    ])
  })

  it('never auto-approves tools or picks an agent, and only logout omits --gemini-dir', () => {
    const all = [
      ...antigravityLaunchArgs({ geminiDir: 'g', processPerSession: true, sandbox: true }),
      ...antigravityLoginArgs('g'),
      ...antigravityLogoutArgs(),
    ]
    expect(all.some((arg) => /dangerously|skip-permissions|^--agent$|auto|yolo/i.test(arg))).toBe(
      false,
    )
    expect(antigravityLoginArgs('/iso/g')).toEqual([
      'acp',
      '--login',
      '--disable-telemetry',
      '--include-default-customizations=false',
      '--gemini-dir',
      '/iso/g',
    ])
    expect(antigravityLogoutArgs()).not.toContain('--gemini-dir')
  })

  it('locks the review-required permission mode in the isolated settings', () => {
    expect(ANTIGRAVITY_ISOLATED_SETTINGS.toolPermission).toBe(ANTIGRAVITY_REVIEW_PERMISSION)
    expect(ANTIGRAVITY_REVIEW_PERMISSION).toBe('request-review')
    expect(ANTIGRAVITY_ISOLATED_SETTINGS.allowNonWorkspaceAccess).toBe(false)
    expect(Object.isFrozen(ANTIGRAVITY_ISOLATED_SETTINGS)).toBe(true)
  })
})

describe('versions', () => {
  it('parses and compares numerically', () => {
    expect(parseAgyVersion('1.5.28\n')).toBe('1.5.28')
    expect(parseAgyVersion('agy version v1.6.0 (build abc)')).toBe('1.6.0')
    expect(parseAgyVersion('no version')).toBeNull()
    expect(compareVersions('1.5.10', '1.5.9')).toBe(1)
    expect(compareVersions('1.5.0', AGY_MIN_VERSION)).toBe(0)
    expect(compareVersions('1.4.99', AGY_MIN_VERSION)).toBe(-1)
  })

  it('locateAgy rejects an outdated CLI and accepts a current one', async () => {
    const bin = await fakeAgyBinary()
    try {
      await expect(locateAgy(bin.path, { readVersion: async () => '1.4.9' })).rejects.toSatisfy(
        (e: unknown) => isAntigravityError(e, 'cli-outdated'),
      )
      const readVersion = vi.fn(async (_path: string, env: NodeJS.ProcessEnv) => {
        expect(env.GEMINI_API_KEY).toBeUndefined()
        return '1.5.28'
      })
      await expect(
        locateAgy(bin.path, { readVersion, env: { PATH: '', GEMINI_API_KEY: 'x' } }),
      ).resolves.toEqual({ path: bin.path, version: '1.5.28' })
    } finally {
      await rm(bin.dir, { recursive: true, force: true })
    }
  })
})

describe('resolveAgyCliPath', () => {
  it('finds agy on PATH and rejects relative configured paths', async () => {
    const bin = await fakeAgyBinary()
    try {
      await expect(resolveAgyCliPath(undefined, { env: { PATH: bin.dir } })).resolves.toBe(bin.path)
      await expect(resolveAgyCliPath(`"${bin.dir}"`)).resolves.toBe(bin.path)
      await expect(resolveAgyCliPath('agy')).rejects.toSatisfy((e: unknown) =>
        isAntigravityError(e, 'cli-missing'),
      )
      await expect(
        resolveAgyCliPath('C:\\tools\\agy.cmd', { platform: 'win32' }),
      ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'cli-missing'))
    } finally {
      await rm(bin.dir, { recursive: true, force: true })
    }
  })
})

describe('isolated directory', () => {
  it('writes locked settings with private modes and cleans up', async () => {
    const dir = await createIsolatedAgyDir()
    try {
      const settingsPath = join(dir.geminiDir, 'antigravity-cli', 'settings.json')
      expect(JSON.parse(await readFile(settingsPath, 'utf8'))).toEqual({
        toolPermission: 'request-review',
        allowNonWorkspaceAccess: false,
        enableTerminalSandbox: true,
        useG1Credits: false,
        notifications: false,
      })
      if (posix) {
        expect((await stat(settingsPath)).mode & 0o777).toBe(0o600)
        expect((await stat(dir.root)).mode & 0o777).toBe(0o700)
      }
    } finally {
      await dir.cleanup()
    }
    await expect(stat(dir.root)).rejects.toThrow()
  })

  it('writes mcp_config.json with mode 0600 and the long timeout', async () => {
    const dir = await createIsolatedAgyDir()
    try {
      const path = await writeMcpConfig(dir.geminiDir, {
        name: 'onyouoffice_panel',
        url: 'http://127.0.0.1:5555/mcp',
        token: 'tok',
        tools: ['insert_text'],
        timeoutSeconds: 3600,
      })
      expect(path).toBe(mcpConfigPath(dir.geminiDir))
      expect(path.endsWith(join('config', 'mcp_config.json'))).toBe(true)
      if (posix) expect((await stat(path)).mode & 0o777).toBe(0o600)
      expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({
        mcpServers: {
          onyouoffice_panel: {
            serverUrl: 'http://127.0.0.1:5555/mcp',
            headers: { Authorization: 'Bearer tok' },
            timeoutSeconds: 3600,
            enabledTools: ['insert_text'],
            tools: { insert_text: { eager: true, background: 'off' } },
          },
        },
      })
    } finally {
      await dir.cleanup()
    }
  })
})

describe('killProcessTree', () => {
  it('kills the POSIX process group', () => {
    const killGroup = vi.fn()
    const child = { pid: 77, kill: vi.fn() }
    killProcessTree(child, { platform: 'linux', killGroup })
    expect(killGroup).toHaveBeenCalledWith(-77, 'SIGKILL')
    expect(child.kill).not.toHaveBeenCalled()
  })

  function fakeTaskkill() {
    const killer = new EventEmitter()
    const spawnImpl = vi.fn(() => killer) as any
    return { killer, spawnImpl }
  }

  it('uses taskkill /T /F without a shell on Windows and stays quiet on success', () => {
    const { killer, spawnImpl } = fakeTaskkill()
    const child = { pid: 9, kill: vi.fn() }
    const onFailure = vi.fn()
    killProcessTree(child, { platform: 'win32', spawnImpl, onFailure })
    expect(spawnImpl).toHaveBeenCalledWith(
      'taskkill',
      ['/PID', '9', '/T', '/F'],
      expect.objectContaining({ shell: false }),
    )
    killer.emit('exit', 0, null)
    expect(child.kill).not.toHaveBeenCalled()
    expect(onFailure).not.toHaveBeenCalled()
  })

  it('falls back to a direct kill and reports when taskkill exits non-zero', () => {
    const { killer, spawnImpl } = fakeTaskkill()
    const child = { pid: 9, kill: vi.fn() }
    const onFailure = vi.fn()
    killProcessTree(child, { platform: 'win32', spawnImpl, onFailure })
    killer.emit('exit', 1, null)
    expect(child.kill).toHaveBeenCalledWith('SIGKILL')
    expect(onFailure).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringMatching(/exit code 1/) }),
    )
  })

  it('falls back to a direct kill and reports when taskkill cannot start', () => {
    const { killer, spawnImpl } = fakeTaskkill()
    const child = { pid: 9, kill: vi.fn() }
    const onFailure = vi.fn()
    killProcessTree(child, { platform: 'win32', spawnImpl, onFailure })
    killer.emit('error', new Error('ENOENT'))
    killer.emit('exit', null, null)
    expect(child.kill).toHaveBeenCalledTimes(1)
    expect(onFailure).toHaveBeenCalledTimes(1)
    const throwing = vi.fn(() => {
      throw new Error('spawn EPERM')
    }) as any
    const other = { pid: 3, kill: vi.fn() }
    killProcessTree(other, { platform: 'win32', spawnImpl: throwing, onFailure })
    expect(other.kill).toHaveBeenCalledWith('SIGKILL')
    expect(onFailure).toHaveBeenCalledTimes(2)
  })

  it('falls back to a direct kill when the group is gone', () => {
    const child = { pid: 5, kill: vi.fn() }
    killProcessTree(child, {
      platform: 'linux',
      killGroup: () => {
        throw new Error('ESRCH')
      },
    })
    expect(child.kill).toHaveBeenCalledWith('SIGKILL')
  })
})
