import { rm, stat } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  classifyTier,
  clearAntigravityProbeCache,
  loginAntigravity,
  logoutAntigravity,
  parseAntigravityModels,
  probeAntigravity,
  readTierId,
  shutdownAntigravityProcesses,
} from '../../src/antigravity/probe'
import { liveAgyProcessCount } from '../../src/antigravity/cli'
import { isAntigravityError } from '../../src/antigravity/errors'
import {
  fakeAgyBinary,
  fakeSpawn,
  readVersionOk,
  SESSION_RESULT,
  type FakeAgy,
  type RpcFrame,
} from './fake-agy'

let bin: { dir: string; path: string }
beforeAll(async () => {
  bin = await fakeAgyBinary()
})
afterAll(async () => {
  await rm(bin.dir, { recursive: true, force: true })
})
beforeEach(() => clearAntigravityProbeCache())

function standardAgy(session: unknown = SESSION_RESULT) {
  return (agy: FakeAgy) => {
    agy.onFrame = (frame: RpcFrame) => {
      if (frame.method === 'initialize')
        agy.reply(frame, { protocolVersion: 1, agentCapabilities: { auth: { logout: {} } } })
      else if (frame.method === 'session/new') agy.reply(frame, session)
      else if (frame.method === 'session/close') agy.reply(frame, {})
    }
  }
}

describe('tier gate', () => {
  it('accepts only consumer g1-* tiers as a subscription', () => {
    expect(classifyTier('g1-sample-tier')).toEqual({ billing: 'subscription', ready: true })
    expect(classifyTier('G1-Plan_2')).toEqual({ billing: 'subscription', ready: true })
    expect(classifyTier('g1-')).toEqual({ billing: 'metered', ready: false })
    expect(classifyTier(`g1-${'x'.repeat(29)}`)).toEqual({ billing: 'metered', ready: false })
    expect(classifyTier('g1-bad tier')).toEqual({ billing: 'metered', ready: false })
    expect(classifyTier('workspace-standard')).toEqual({ billing: 'metered', ready: false })
    expect(classifyTier('workspace-standard', true)).toEqual({ billing: 'metered', ready: true })
    expect(classifyTier(undefined, true)).toEqual({ billing: 'unknown', ready: false })
  })

  it('reads the tier from _meta', () => {
    expect(readTierId(SESSION_RESULT)).toBe('g1-sample-tier')
    expect(readTierId({ _meta: { antigravity: { tier: 'g1-flat' } } })).toBe('g1-flat')
    expect(readTierId({})).toBeUndefined()
  })
})

describe('model parsing', () => {
  it('reads models and thought_level options from configOptions', () => {
    expect(parseAntigravityModels(SESSION_RESULT)).toEqual({
      models: [
        { id: 'model-alpha', name: 'Model Alpha' },
        { id: 'model-beta', name: 'Model Beta' },
      ],
      currentModelId: 'model-alpha',
      efforts: [
        { value: 'low', name: 'Low' },
        { value: 'medium', name: 'Medium' },
        { value: 'high', name: 'High' },
      ],
      currentEffort: 'medium',
    })
  })

  it('falls back to models.availableModels and skips junk', () => {
    expect(
      parseAntigravityModels({
        models: {
          currentModelId: 'm2',
          availableModels: [
            { modelId: 'm1', name: 'One' },
            { modelId: 'm2' },
            { name: 'no id' },
            { modelId: 'm1' },
          ],
        },
      }),
    ).toEqual({
      models: [
        { id: 'm1', name: 'One' },
        { id: 'm2', name: 'm2' },
      ],
      currentModelId: 'm2',
      efforts: [],
    })
    expect(parseAntigravityModels(null)).toEqual({ models: [], efforts: [] })
  })
})

describe('probeAntigravity', () => {
  it('runs initialize → session/new → session/close without a prompt and reports ready', async () => {
    const { spawnImpl, children } = fakeSpawn(standardAgy())
    const status = await probeAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl,
      killGroup: () => {},
    })
    expect(status).toMatchObject({
      state: 'ready',
      billing: 'subscription',
      tier: 'g1-sample-tier',
      version: '1.5.28',
      currentModelId: 'model-alpha',
      supportsLogout: true,
    })
    const agy = children[0]!
    const methods = agy.received.map((f) => f.method)
    expect(methods).toEqual(['initialize', 'session/new', 'session/close'])
    expect(methods).not.toContain('session/prompt')
    const init = agy.received[0]!.params
    expect(init.clientInfo).toEqual({
      name: 'onyouoffice',
      title: 'Onyou Office',
      version: '1.0.0',
    })
    expect(agy.received[1]!.params).toEqual({ cwd: expect.any(String), mcpServers: [] })
    expect(agy.args).toContain('--gemini-dir')
    expect(agy.options.shell).toBe(false)
  })

  it('caches for 30 s per CLI path', async () => {
    const { spawnImpl, children } = fakeSpawn(standardAgy())
    let clock = 1_000
    const readVersion = vi.fn(readVersionOk)
    const opts = {
      cliPath: bin.path,
      readVersion,
      spawnImpl,
      killGroup: () => {},
      now: () => clock,
    }
    await probeAntigravity(opts)
    clock += 29_000
    await probeAntigravity(opts)
    expect(children).toHaveLength(1)
    expect(readVersion).toHaveBeenCalledTimes(1) // a cache hit starts no process at all
    clock += 2_000
    await probeAntigravity(opts)
    expect(children).toHaveLength(2)
    expect(readVersion).toHaveBeenCalledTimes(2)
  })

  it('reports a non-g1 tier as metered, and a missing tier as not ready', async () => {
    const metered = { ...SESSION_RESULT, _meta: { antigravity: { tier: { id: 'standard-tier' } } } }
    const a = fakeSpawn(standardAgy(metered))
    const status = await probeAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl: a.spawnImpl,
      killGroup: () => {},
    })
    expect(status).toMatchObject({ state: 'metered', billing: 'metered', tier: 'standard-tier' })
    clearAntigravityProbeCache()
    const b = fakeSpawn(standardAgy({ sessionId: 's' }))
    const missing = await probeAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl: b.spawnImpl,
      killGroup: () => {},
    })
    expect(missing).toMatchObject({ state: 'error', billing: 'unknown' })
  })

  it('does not cache a failed probe', async () => {
    const { spawnImpl, children } = fakeSpawn((agy) => {
      agy.onFrame = (frame) => agy.replyError(frame, -32603, 'internal')
    })
    const opts = {
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl,
      killGroup: () => {},
      now: () => 0,
    }
    expect((await probeAntigravity(opts)).state).toBe('error')
    await probeAntigravity(opts)
    expect(children).toHaveLength(2)
  })

  it('reports signed-out on an auth error', async () => {
    const { spawnImpl } = fakeSpawn((agy) => {
      agy.onFrame = (frame) => {
        if (frame.method === 'initialize') agy.reply(frame, {})
        else if (frame.method === 'session/new')
          agy.replyError(frame, -32000, 'Authentication required')
      }
    })
    const status = await probeAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl,
      killGroup: () => {},
    })
    expect(status.state).toBe('signed-out')
  })

  it('reports an outdated CLI without launching it', async () => {
    const { spawnImpl, children } = fakeSpawn(standardAgy())
    const status = await probeAntigravity({
      cliPath: bin.path,
      readVersion: async () => '1.4.0',
      spawnImpl,
    })
    expect(status.state).toBe('cli-outdated')
    expect(children).toHaveLength(0)
  })
})

describe('loginAntigravity', () => {
  it('signs in with an isolated --gemini-dir and removes it afterwards', async () => {
    const { spawnImpl, children } = fakeSpawn((agy) => {
      queueMicrotask(() => agy.emit('exit', 0, null))
    })
    await loginAntigravity({ cliPath: bin.path, readVersion: readVersionOk, spawnImpl })
    const agy = children[0]!
    expect(agy.args.slice(0, 2)).toEqual(['acp', '--login'])
    const dir = agy.args[agy.args.indexOf('--gemini-dir') + 1]!
    expect(dir).toBeTruthy()
    expect(agy.options.shell).toBe(false)
    await expect(stat(dir)).rejects.toThrow()
  })
})

describe('loginAntigravity cancellation', () => {
  it('never spawns when cancelled before or while agy is located', async () => {
    const { spawnImpl, children } = fakeSpawn(() => {})
    const pre = new AbortController()
    pre.abort()
    await expect(
      loginAntigravity({
        cliPath: bin.path,
        readVersion: readVersionOk,
        spawnImpl,
        signal: pre.signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    const during = new AbortController()
    const readVersion = async () => {
      during.abort()
      return 'agy 1.5.28'
    }
    await expect(
      loginAntigravity({ cliPath: bin.path, readVersion, spawnImpl, signal: during.signal }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    expect(children).toHaveLength(0)
  })

  it('kills the sign-in tree and settles at once when cancelled mid sign-in', async () => {
    const killGroup = vi.fn()
    const controller = new AbortController()
    const { spawnImpl, children } = fakeSpawn(() => queueMicrotask(() => controller.abort()))
    await expect(
      loginAntigravity({
        cliPath: bin.path,
        readVersion: readVersionOk,
        spawnImpl,
        killGroup,
        signal: controller.signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    expect(children).toHaveLength(1)
    if (process.platform !== 'win32') {
      expect(children[0]!.options.detached).toBe(true)
      expect(killGroup).toHaveBeenCalledWith(-children[0]!.pid, 'SIGKILL')
    }
    expect(liveAgyProcessCount()).toBe(0)
  })
})

describe('shutdownAntigravityProcesses', () => {
  it('kills every live agy tree and forgets it', async () => {
    const killGroup = vi.fn()
    const { spawnImpl, children } = fakeSpawn(() => {})
    const login = loginAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl,
      killGroup,
    })
    login.catch(() => undefined)
    await vi.waitFor(() => expect(children).toHaveLength(1))
    expect(liveAgyProcessCount()).toBe(1)
    shutdownAntigravityProcesses()
    expect(liveAgyProcessCount()).toBe(0)
    if (process.platform !== 'win32')
      expect(killGroup).toHaveBeenCalledWith(-children[0]!.pid, 'SIGKILL')
    // the exit that follows the kill settles the sign-in
    children[0]!.emit('exit', null, 'SIGKILL')
    await expect(login).rejects.toThrow()
  })
})

describe('logoutAntigravity', () => {
  it('calls ACP logout, falls back to auth/logout, and launches without --gemini-dir', async () => {
    const { spawnImpl, children } = fakeSpawn((agy) => {
      agy.onFrame = (frame) => {
        if (frame.method === 'initialize') agy.reply(frame, {})
        else if (frame.method === 'logout') agy.replyError(frame, -32601, 'Method not found')
        else if (frame.method === 'auth/logout') agy.reply(frame, {})
      }
    })
    await logoutAntigravity({
      cliPath: bin.path,
      readVersion: readVersionOk,
      spawnImpl,
      killGroup: () => {},
    })
    const agy = children[0]!
    expect(agy.args).not.toContain('--gemini-dir')
    expect(agy.received.map((f) => f.method)).toEqual(['initialize', 'logout', 'auth/logout'])
  })
})
