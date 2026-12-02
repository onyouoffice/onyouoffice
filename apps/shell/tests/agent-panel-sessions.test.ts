import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AgentEvent } from '../src/shared/agent-panel-api'
import { liveAgentProcessCount, stopAllAgentProcesses } from '../src/main/agent-panel/agent-process'
import type { AgentSession, AgentSessionOptions } from '../src/main/agent-panel/agent-session'
import { AgentSessionRegistry } from '../src/main/agent-panel/agent-registry'
import { ClaudeAgentSession, resetClaudeAgentAuthCache } from '../src/main/agent-panel/claude-agent'
import { CodexAgentSession } from '../src/main/agent-panel/codex-agent'

const FIXTURES = join(__dirname, 'fixtures')

type Kind = 'claude' | 'codex'

function launchFor(kind: Kind) {
  return {
    command: process.execPath,
    prefixArgs: [
      join(FIXTURES, kind === 'claude' ? 'fake-claude-agent.mjs' : 'fake-codex-app-server.mjs'),
    ],
  }
}

/** A session on a fake CLI that records every event. */
function harness(kind: Kind, cwd: string, extra: Partial<AgentSessionOptions> = {}) {
  const events: AgentEvent[] = []
  const waiters: Array<{
    test: (event: AgentEvent) => boolean
    resolve: (event: AgentEvent) => void
  }> = []
  const emit = (event: AgentEvent) => {
    events.push(event)
    for (const waiter of [...waiters]) {
      if (waiter.test(event)) {
        waiters.splice(waiters.indexOf(waiter), 1)
        waiter.resolve(event)
      }
    }
  }
  const options: AgentSessionOptions = {
    cwd,
    emit,
    launch: launchFor(kind),
    stopGraceMs: 300,
    interruptGraceMs: 400,
    ...extra,
  }
  const session: AgentSession =
    kind === 'claude' ? new ClaudeAgentSession(options) : new CodexAgentSession(options)
  const next = <T extends AgentEvent['type']>(type: T, from = 0) =>
    new Promise<Extract<AgentEvent, { type: T }>>((resolve, reject) => {
      const found = events.slice(from).find((event) => event.type === type)
      if (found) return resolve(found as Extract<AgentEvent, { type: T }>)
      const timer = setTimeout(() => reject(new Error(`no ${type} event`)), 8_000)
      waiters.push({
        test: (event) => event.type === type,
        resolve: (event) => {
          clearTimeout(timer)
          resolve(event as Extract<AgentEvent, { type: T }>)
        },
      })
    })
  const text = () =>
    events
      .filter(
        (event): event is Extract<AgentEvent, { type: 'message-chunk' }> =>
          event.type === 'message-chunk',
      )
      .map((event) => event.text)
      .join('')
  return { session, events, next, text }
}

function alive(pid: number | undefined): boolean {
  if (pid === undefined) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

let cwd: string
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'agent-panel-test-'))
  resetClaudeAgentAuthCache()
})
afterEach(async () => {
  await stopAllAgentProcesses(100)
  await rm(cwd, { recursive: true, force: true })
  delete process.env.FAKE_IGNORE_TERM
  delete process.env.FAKE_IGNORE_INTERRUPT
  delete process.env.FAKE_SIGNED_OUT
})

describe.each<Kind>(['claude', 'codex'])('%s agent session', (kind) => {
  const trigger = kind === 'claude' ? 'write' : 'run'
  const allowWord = kind === 'claude' ? 'allow' : 'accept'
  const denyWord = kind === 'claude' ? 'deny' : 'decline'

  it('streams a reply and ends the turn', async () => {
    const h = harness(kind, cwd)
    await h.session.prompt('hello')
    expect((await h.next('turn-end')).stopReason).toBe('end_turn')
    expect(h.text()).toBe('echo: hello')
    expect(h.events[0]).toEqual({ type: 'starting' })
    await h.session.close()
  })

  it('shows a tool card and a permission card; Allow once reaches the CLI', async () => {
    const h = harness(kind, cwd)
    await h.session.prompt(trigger)
    const request = await h.next('permission-request')
    expect(h.events.some((event) => event.type === 'tool-call')).toBe(true)
    expect(h.session.respondPermission(request.requestId, true)).toBe(true)
    // a second click on the same card is a no-op
    expect(h.session.respondPermission(request.requestId, false)).toBe(false)
    expect((await h.next('turn-end')).stopReason).toBe('end_turn')
    expect(h.text()).toContain(`decision: ${allowWord}`)
    expect(h.events).toContainEqual({
      type: 'permission-resolved',
      requestId: request.requestId,
      outcome: 'allowed',
    })
    await h.session.close()
  })

  it('Deny reaches the CLI as a refusal', async () => {
    const h = harness(kind, cwd)
    await h.session.prompt(trigger)
    const request = await h.next('permission-request')
    expect(h.session.respondPermission(request.requestId, false)).toBe(true)
    await h.next('turn-end')
    expect(h.text()).toContain(`decision: ${denyWord}`)
    const update = h.events.find((event) => event.type === 'tool-call-update')
    expect(update && 'status' in update ? update.status : undefined).toBe('failed')
    await h.session.close()
  })

  it('Stop while a card waits: the card is dropped and the turn ends cancelled', async () => {
    const h = harness(kind, cwd)
    await h.session.prompt('hang')
    const request = await h.next('permission-request')
    await h.session.cancel()
    expect(h.events).toContainEqual({
      type: 'permission-resolved',
      requestId: request.requestId,
      outcome: 'cancelled',
    })
    expect((await h.next('turn-end')).stopReason).toBe('cancelled')
    // too late to answer
    expect(h.session.respondPermission(request.requestId, true)).toBe(false)
    // the session is still usable
    const from = h.events.length
    await h.session.prompt('again')
    await h.next('turn-end', from)
    expect(h.text()).toContain('echo: again')
    await h.session.close()
  })

  it('Stop on a CLI that ignores the interrupt ends the process', async () => {
    process.env.FAKE_IGNORE_INTERRUPT = '1'
    const h = harness(kind, cwd)
    await h.session.prompt('hang')
    await h.next('permission-request')
    const pid = h.session.pid
    expect(alive(pid)).toBe(true)
    await h.session.cancel()
    expect((await h.next('turn-end')).stopReason).toBe('cancelled')
    await h.next('closed')
    expect(alive(pid)).toBe(false)
    await h.session.close()
  })

  it('close ends the process, even one that ignores SIGTERM', async () => {
    process.env.FAKE_IGNORE_TERM = '1'
    const h = harness(kind, cwd)
    await h.session.prompt('hang')
    const request = await h.next('permission-request')
    const pid = h.session.pid
    expect(alive(pid)).toBe(true)
    await h.session.close()
    expect(alive(pid)).toBe(false)
    expect(h.events).toContainEqual({
      type: 'permission-resolved',
      requestId: request.requestId,
      outcome: 'cancelled',
    })
    expect(liveAgentProcessCount()).toBe(0)
    await expect(h.session.prompt('more')).rejects.toThrow(/closed/)
  })

  it('a signed-out CLI is reported, and no session process stays behind', async () => {
    process.env.FAKE_SIGNED_OUT = '1'
    const h = harness(kind, cwd)
    await expect(h.session.prompt('hello')).rejects.toThrow(/not signed in/)
    expect(liveAgentProcessCount()).toBe(0)
    await h.session.close()
  })

  it('runs in the chosen folder', async () => {
    const file = join(cwd, 'seen.json')
    const key = kind === 'claude' ? 'FAKE_ARGS_FILE' : 'FAKE_PARAMS_FILE'
    process.env[key] = file
    try {
      const h = harness(kind, cwd)
      await h.session.prompt('hello')
      await h.next('turn-end')
      const seen = JSON.parse(await readFile(file, 'utf8')) as {
        cwd: string
        args?: string[]
        params?: Record<string, unknown>
      }
      expect(await import('node:fs/promises').then((fs) => fs.realpath(seen.cwd))).toBe(
        await import('node:fs/promises').then((fs) => fs.realpath(cwd)),
      )
      if (kind === 'claude') {
        expect(seen.args).toContain('--permission-prompt-tool')
        expect(seen.args).toContain('stdio')
        expect(seen.args).not.toContain('bypassPermissions')
        expect(seen.args).not.toContain('--dangerously-skip-permissions')
      } else {
        expect(seen.params).toMatchObject({
          cwd,
          approvalPolicy: 'untrusted',
          sandbox: 'workspace-write',
        })
      }
      await h.session.close()
    } finally {
      delete process.env[key]
    }
  })
})

describe('process cleanup reaches what the agent started', () => {
  it.skipIf(process.platform === 'win32')('close ends a command the CLI left running', async () => {
    const h = harness('claude', cwd)
    await h.session.prompt('spawn')
    await h.next('turn-end')
    const childPid = Number(/child: (\d+)/.exec(h.text())?.[1])
    expect(alive(childPid)).toBe(true)
    await h.session.close()
    // the group kill can land a moment after the leader is reaped
    for (let i = 0; i < 20 && alive(childPid); i++) await new Promise((r) => setTimeout(r, 25))
    expect(alive(childPid)).toBe(false)
  })
})

describe('codex thread settings', () => {
  it.each([
    ['never', 'workspaceWrite', /never to ask/],
    ['untrusted', 'dangerFullAccess', /full disk access/],
  ])('refuses a thread the config turned into %s / %s', async (policy, sandbox, message) => {
    process.env.FAKE_POLICY = policy
    process.env.FAKE_SANDBOX = sandbox
    try {
      const h = harness('codex', cwd)
      await expect(h.session.prompt('hello')).rejects.toThrow(message)
      expect(liveAgentProcessCount()).toBe(0)
      await h.session.close()
    } finally {
      delete process.env.FAKE_POLICY
      delete process.env.FAKE_SANDBOX
    }
  })
})

describe('AgentSessionRegistry', () => {
  it('closing an owner ends its sessions and their processes, and only those', async () => {
    const registry = new AgentSessionRegistry((kind, options) =>
      kind === 'claude'
        ? new ClaudeAgentSession({ ...options, launch: launchFor('claude'), stopGraceMs: 200 })
        : new CodexAgentSession({ ...options, launch: launchFor('codex'), stopGraceMs: 200 }),
    )
    const events: string[] = []
    const a = registry.create(1, 'claude', cwd, (id, event) => events.push(`${id}:${event.type}`))
    const b = registry.create(1, 'codex', cwd, () => undefined)
    const c = registry.create(2, 'claude', cwd, () => undefined)
    await registry.get(a, 1)!.prompt('hello')
    await registry.get(b, 1)!.prompt('hello')
    await registry.get(c, 2)!.prompt('hello')
    // another owner cannot reach a session
    expect(registry.get(a, 2)).toBeUndefined()
    const pids = [registry.get(a, 1)!.pid, registry.get(b, 1)!.pid]
    const otherPid = registry.get(c, 2)!.pid
    await registry.closeForOwner(1)
    expect(pids.map(alive)).toEqual([false, false])
    expect(alive(otherPid)).toBe(true)
    expect(registry.size).toBe(1)
    await registry.closeAll()
    expect(alive(otherPid)).toBe(false)
    expect(liveAgentProcessCount()).toBe(0)
  })
})
