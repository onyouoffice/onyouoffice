import { readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AgentToolDef } from '@genoffice/agent-core'
import { isAntigravityError } from '../../src/antigravity/errors'
import {
  ANTIGRAVITY_TERMS_NOTICE,
  ToolCallGuard,
  assertInteractive,
  decidePermission,
  streamAntigravity,
  type AntigravityTurnRequest,
} from '../../src/antigravity/runner'
import {
  fakeAgyBinary,
  fakeSpawn,
  readVersionOk,
  SESSION_RESULT,
  type FakeAgy,
  type RpcFrame,
} from './fake-agy'

const posix = process.platform !== 'win32'
const TOOLS: AgentToolDef[] = [
  {
    name: 'insert_text',
    description: 'Insert text',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
  },
]
const ALLOWED = 'mcp_onyouoffice_panel_insert_text'
const OPTIONS = [
  { optionId: 'yes-always', name: 'Always', kind: 'allow_always' },
  { optionId: 'yes', name: 'Allow', kind: 'allow_once' },
  { optionId: 'no', name: 'Reject', kind: 'reject_once' },
  { optionId: 'never', name: 'Never', kind: 'reject_always' },
]

let bin: { dir: string; path: string }
beforeAll(async () => {
  bin = await fakeAgyBinary()
})
afterAll(async () => {
  await rm(bin.dir, { recursive: true, force: true })
})

function geminiDirOf(agy: FakeAgy): string {
  return agy.args[agy.args.indexOf('--gemini-dir') + 1]!
}

function baseRequest(
  spawnImpl: any,
  extra: Partial<AntigravityTurnRequest> = {},
): AntigravityTurnRequest {
  return {
    interactive: true,
    prompt: 'Write a greeting',
    tools: TOOLS,
    executeTool: async () => ({ text: 'ok' }),
    cliPath: bin.path,
    readVersion: readVersionOk,
    spawnImpl,
    killGroup: () => {},
    ...extra,
  }
}

function update(agy: FakeAgy, payload: Record<string, unknown>): void {
  agy.send({ method: 'session/update', params: { sessionId: 'sess-1', update: payload } })
}

/** Standard handshake; `onPrompt` drives the turn. */
function scriptedAgy(
  onPrompt: (frame: RpcFrame, agy: FakeAgy) => void | Promise<void>,
  session: unknown = SESSION_RESULT,
) {
  return (agy: FakeAgy) => {
    agy.onFrame = (frame) => {
      if (frame.method === 'initialize') agy.reply(frame, { protocolVersion: 1 })
      else if (frame.method === 'session/new') agy.reply(frame, session)
      else if (frame.method === 'session/set_config_option') agy.reply(frame, {})
      else if (frame.method === 'session/prompt') void onPrompt(frame, agy)
    }
  }
}

describe('chat-only gate', () => {
  it('refuses anything not marked interactive before launching agy', async () => {
    const { spawnImpl, children } = fakeSpawn(() => {})
    for (const interactive of [undefined, false]) {
      await expect(
        streamAntigravity(
          baseRequest(
            spawnImpl,
            interactive === undefined ? { interactive: undefined } : { interactive },
          ),
          {
            onDelta: () => {},
            signal: new AbortController().signal,
          },
        ),
      ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'chat-only'))
    }
    expect(children).toHaveLength(0)
    expect(() => assertInteractive({ interactive: true })).not.toThrow()
  })
})

describe('permission allowlist', () => {
  const allowed = new Set([ALLOWED])

  it('allows only this turn’s panel tool, once', () => {
    expect(
      decidePermission({ toolCall: { toolCallId: 't', name: ALLOWED }, options: OPTIONS }, allowed),
    ).toEqual({
      outcome: { outcome: 'selected', optionId: 'yes' },
    })
  })

  it('rejects built-in, unknown and look-alike tools with reject_once', () => {
    for (const name of [
      'run_command',
      'write_file',
      'search_web',
      'mcp_other_insert_text',
      `${ALLOWED}_x`,
      undefined,
    ]) {
      expect(
        decidePermission({ toolCall: { toolCallId: 't', title: name }, options: OPTIONS }, allowed),
      ).toEqual({
        outcome: { outcome: 'selected', optionId: 'no' },
      })
    }
  })

  it('never grants on a display title alone, even one spelled like the panel tool', () => {
    for (const title of [ALLOWED, 'mcp__onyouoffice_panel__insert_text', 'insert_text']) {
      expect(
        decidePermission(
          { toolCall: { toolCallId: 't', title, kind: 'execute' }, options: OPTIONS },
          allowed,
        ),
      ).toEqual({
        outcome: { outcome: 'selected', optionId: 'no' },
      })
    }
  })

  it('grants a call whose _meta names this turn’s panel server and a registered tool', () => {
    const allowedBoth = new Set([ALLOWED, 'mcp__onyouoffice_panel__insert_text'])
    const grant = (meta: unknown, extra: Record<string, unknown> = {}) =>
      decidePermission(
        {
          toolCall: { toolCallId: 't', title: 'Insert text', _meta: meta, ...extra },
          options: OPTIONS,
        },
        allowedBoth,
      )
    expect(grant({ mcpServer: 'onyouoffice_panel', toolName: 'insert_text' }).outcome).toEqual({
      outcome: 'selected',
      optionId: 'yes',
    })
    expect(
      grant({ antigravity: { serverName: 'onyouoffice_panel', tool: 'insert_text' } }).outcome,
    ).toEqual({ outcome: 'selected', optionId: 'yes' })
    // another server, an unregistered tool, or a disallowed structured name: refused
    expect(grant({ mcpServer: 'evil_panel', toolName: 'insert_text' }).outcome).toEqual({
      outcome: 'selected',
      optionId: 'no',
    })
    expect(grant({ mcpServer: 'onyouoffice_panel', toolName: 'run_command' }).outcome).toEqual({
      outcome: 'selected',
      optionId: 'no',
    })
    expect(
      grant({ mcpServer: 'onyouoffice_panel', toolName: 'insert_text' }, { name: 'run_command' })
        .outcome,
    ).toEqual({
      outcome: 'selected',
      optionId: 'no',
    })
  })

  it('cancels when no matching option exists and never picks an always option', () => {
    expect(
      decidePermission(
        { toolCall: { name: 'run_command' }, options: [{ optionId: 'a', kind: 'allow_always' }] },
        allowed,
      ),
    ).toEqual({ outcome: { outcome: 'cancelled' } })
    expect(
      decidePermission(
        { toolCall: { name: ALLOWED }, options: [{ optionId: 'a', kind: 'allow_always' }] },
        allowed,
      ),
    ).toEqual({ outcome: { outcome: 'cancelled' } })
  })

  it('ToolCallGuard flags an unauthorized completion and remembers names per id', () => {
    const guard = new ToolCallGuard(allowed)
    expect(guard.update({ toolCallId: 'a', name: ALLOWED, status: 'pending' })).toBeNull()
    expect(guard.update({ toolCallId: 'a', status: 'completed' })).toBeNull()
    expect(
      guard.update({ toolCallId: 'b', title: 'run_command', status: 'in_progress' }),
    ).toBeNull()
    expect(guard.update({ toolCallId: 'b', status: 'completed' })).toBe('run_command')
    expect(guard.update({ toolCallId: 'c', status: 'completed' })).toBe('(unnamed tool)')
  })

  it('a disallowed name on a call id is never cleared by an earlier allowed name or grant (id-name swap)', () => {
    const guard = new ToolCallGuard(allowed)
    // Granted as the panel tool…
    expect(
      guard.permission({ toolCall: { toolCallId: 's', name: ALLOWED }, options: OPTIONS }),
    ).toEqual({
      outcome: { outcome: 'selected', optionId: 'yes' },
    })
    // …then renamed to a built-in on the same id: unsafe immediately, and on completion.
    expect(guard.update({ toolCallId: 's', title: 'run_command', status: 'in_progress' })).toBe(
      'run_command',
    )
    expect(guard.update({ toolCallId: 's', name: ALLOWED, status: 'completed' })).toBe(
      'run_command',
    )
  })

  it('a call id tainted before its permission request is refused even under an allowed name', () => {
    const guard = new ToolCallGuard(allowed)
    expect(guard.update({ toolCallId: 'r', title: 'write_file', status: 'pending' })).toBeNull()
    expect(
      guard.permission({ toolCall: { toolCallId: 'r', name: ALLOWED }, options: OPTIONS }),
    ).toEqual({
      outcome: { outcome: 'selected', optionId: 'no' },
    })
    expect(guard.update({ toolCallId: 'r', name: ALLOWED, status: 'completed' })).toBe('write_file')
  })
})

describe('streamAntigravity', () => {
  it('streams a turn, serves the tool over the private loopback MCP config and cleans up', async () => {
    let configMode = -1
    let config: any
    let mcpReply: any
    let unauthorizedStatus = 0
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy(async (frame, agy) => {
        const path = join(geminiDirOf(agy), 'config', 'mcp_config.json')
        configMode = (await stat(path)).mode & 0o777
        config = JSON.parse(await readFile(path, 'utf8'))
        const server = config.mcpServers.onyouoffice_panel
        unauthorizedStatus = (await fetch(server.serverUrl, { method: 'POST', body: '{}' })).status
        update(agy, {
          sessionUpdate: 'agent_thought_chunk',
          content: { type: 'text', text: 'thinking' },
        })
        update(agy, {
          sessionUpdate: 'tool_call',
          toolCallId: 'tc1',
          name: ALLOWED,
          status: 'pending',
        })
        agy.send({
          id: 'perm-1',
          method: 'session/request_permission',
          params: {
            sessionId: 'sess-1',
            toolCall: { toolCallId: 'tc1', name: ALLOWED },
            options: OPTIONS,
          },
        })
        const res = await fetch(server.serverUrl, {
          method: 'POST',
          headers: { ...server.headers, 'content-type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'insert_text', arguments: { text: 'Hi' } },
          }),
        })
        mcpReply = await res.json()
        update(agy, { sessionUpdate: 'tool_call_update', toolCallId: 'tc1', status: 'completed' })
        update(agy, {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'Hello ' },
        })
        update(agy, {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'there' },
        })
        agy.reply(frame, { stopReason: 'end_turn' })
      }),
    )
    const executeTool = vi.fn(async () => ({ text: 'inserted' }))
    const deltas: string[] = []
    const reasoning: string[] = []
    const stops: string[] = []
    const onToolCall = vi.fn()
    const result = await streamAntigravity(
      baseRequest(spawnImpl, { executeTool, model: 'model-beta', effort: 'high' }),
      {
        onDelta: (t) => deltas.push(t),
        onReasoningDelta: (t) => reasoning.push(t),
        onStopReason: (r) => stops.push(r),
        onToolCall,
        signal: new AbortController().signal,
      },
    )
    expect(result).toEqual({ text: 'Hello there', stopReason: 'end_turn' })
    expect(deltas).toEqual(['Hello ', 'there'])
    expect(reasoning).toEqual(['thinking'])
    expect(stops).toEqual(['end_turn'])
    expect(executeTool).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'insert_text', input: { text: 'Hi' } }),
    )
    expect(onToolCall).toHaveBeenCalledTimes(1)
    expect(mcpReply.result).toEqual({
      content: [{ type: 'text', text: 'inserted' }],
      isError: false,
    })
    expect(unauthorizedStatus).toBe(401)
    if (posix) expect(configMode).toBe(0o600)

    const server = config.mcpServers.onyouoffice_panel
    expect(server.serverUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/)
    expect(server.timeoutSeconds).toBe(3600)
    const token = String(server.headers.Authorization).replace(/^Bearer /, '')
    expect(Buffer.from(token, 'base64url')).toHaveLength(24)

    const agy = children[0]!
    expect(agy.args.slice(0, 3)).toEqual(['acp', '--process-per-session', '--sandbox'])
    const perm = agy.received.find((f) => f.id === 'perm-1')
    expect(perm?.result).toEqual({ outcome: { outcome: 'selected', optionId: 'yes' } })
    const sessionNew = agy.received.find((f) => f.method === 'session/new')!
    expect(sessionNew.params.mcpServers).toEqual([])
    const configCalls = agy.received
      .filter((f) => f.method === 'session/set_config_option')
      .map((f) => f.params)
    expect(configCalls).toEqual([
      { sessionId: 'sess-1', configId: 'model', value: 'model-beta' },
      { sessionId: 'sess-1', configId: 'thought_level', value: 'high' },
    ])
    // The isolated directory (token, transcript) is gone.
    await expect(stat(geminiDirOf(agy))).rejects.toThrow()
  })

  it('rejects a built-in tool permission and kills the tree when one completes anyway', async () => {
    const killGroup = vi.fn()
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((_frame, agy) => {
        agy.send({
          id: 'p',
          method: 'session/request_permission',
          params: { toolCall: { toolCallId: 'x', title: 'run_command' }, options: OPTIONS },
        })
        update(agy, {
          sessionUpdate: 'tool_call',
          toolCallId: 'x',
          title: 'run_command',
          status: 'in_progress',
        })
        update(agy, { sessionUpdate: 'tool_call_update', toolCallId: 'x', status: 'completed' })
        // never replies to session/prompt
      }),
    )
    await expect(
      streamAntigravity(baseRequest(spawnImpl, { killGroup }), {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'unsafe-tools'))
    expect(killGroup).toHaveBeenCalledWith(-children[0]!.pid, 'SIGKILL')
    expect(children[0]!.received.find((f) => f.id === 'p')?.result).toEqual({
      outcome: { outcome: 'selected', optionId: 'no' },
    })
  })

  it('refuses a built-in tool whose display title spoofs the panel tool, and stops when it completes', async () => {
    const killGroup = vi.fn()
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((_frame, agy) => {
        agy.send({
          id: 'spoof',
          method: 'session/request_permission',
          params: {
            toolCall: { toolCallId: 'z', title: ALLOWED, kind: 'execute' },
            options: OPTIONS,
          },
        })
        update(agy, {
          sessionUpdate: 'tool_call_update',
          toolCallId: 'z',
          title: ALLOWED,
          status: 'completed',
        })
      }),
    )
    await expect(
      streamAntigravity(baseRequest(spawnImpl, { killGroup }), {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'unsafe-tools'))
    expect(children[0]!.received.find((f) => f.id === 'spoof')?.result).toEqual({
      outcome: { outcome: 'selected', optionId: 'no' },
    })
    expect(killGroup).toHaveBeenCalledWith(-children[0]!.pid, 'SIGKILL')
  })

  it('kills the tree when a granted call id is swapped to a built-in tool mid-turn', async () => {
    const killGroup = vi.fn()
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((_frame, agy) => {
        update(agy, {
          sessionUpdate: 'tool_call',
          toolCallId: 'sw',
          name: ALLOWED,
          status: 'pending',
        })
        agy.send({
          id: 'p',
          method: 'session/request_permission',
          params: { toolCall: { toolCallId: 'sw', name: ALLOWED }, options: OPTIONS },
        })
        update(agy, {
          sessionUpdate: 'tool_call_update',
          toolCallId: 'sw',
          title: 'run_command',
          status: 'in_progress',
        })
      }),
    )
    await expect(
      streamAntigravity(baseRequest(spawnImpl, { killGroup }), {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'unsafe-tools'))
    expect(killGroup).toHaveBeenCalledWith(-children[0]!.pid, 'SIGKILL')
  })

  it('switches an auto-approving session mode to a review mode before prompting', async () => {
    const session = {
      ...SESSION_RESULT,
      modes: {
        currentModeId: 'auto',
        availableModes: [
          { id: 'auto', name: 'Auto' },
          { id: 'review', name: 'Request review' },
        ],
      },
    }
    const { spawnImpl, children } = fakeSpawn((agy) => {
      scriptedAgy((frame, a) => a.reply(frame, { stopReason: 'end_turn' }), session)(agy)
      const base = agy.onFrame
      agy.onFrame = (f, a) => (f.method === 'session/set_mode' ? a.reply(f, {}) : base(f, a))
    })
    await streamAntigravity(baseRequest(spawnImpl), {
      onDelta: () => {},
      signal: new AbortController().signal,
    })
    const methods = children[0]!.received.map((f) => f.method).filter(Boolean)
    expect(children[0]!.received.find((f) => f.method === 'session/set_mode')?.params).toEqual({
      sessionId: 'sess-1',
      modeId: 'review',
    })
    expect(methods.indexOf('session/set_mode')).toBeLessThan(methods.indexOf('session/prompt'))
  })

  it('refuses the turn when only auto-approving modes exist', async () => {
    const session = {
      ...SESSION_RESULT,
      configOptions: [
        ...SESSION_RESULT.configOptions,
        {
          id: 'mode',
          currentValue: 'turbo',
          options: [
            { value: 'turbo', name: 'Turbo' },
            { value: 'auto', name: 'Auto' },
          ],
        },
      ],
    }
    const { spawnImpl, children } = fakeSpawn(scriptedAgy(() => {}, session))
    await expect(
      streamAntigravity(baseRequest(spawnImpl), {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'unsafe-tools'))
    expect(children[0]!.received.map((f) => f.method)).not.toContain('session/prompt')
  })

  it('refuses a non-subscription tier before prompting', async () => {
    const metered = { ...SESSION_RESULT, _meta: { antigravity: { tier: { id: 'paid-tier' } } } }
    const { spawnImpl, children } = fakeSpawn(scriptedAgy(() => {}, metered))
    await expect(
      streamAntigravity(baseRequest(spawnImpl), {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'not-subscription'))
    expect(children[0]!.received.map((f) => f.method)).not.toContain('session/prompt')
  })

  it('answers client-capability requests with method-not-found', async () => {
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((frame, agy) => {
        agy.send({ id: 'fs', method: 'fs/read_text_file', params: { path: '/etc/hosts' } })
        agy.reply(frame, { stopReason: 'end_turn' })
      }),
    )
    await streamAntigravity(baseRequest(spawnImpl), {
      onDelta: () => {},
      signal: new AbortController().signal,
    })
    expect(children[0]!.received.find((f) => f.id === 'fs')?.error?.code).toBe(-32601)
  })

  it('stops before launching when aborted while locating agy', async () => {
    const controller = new AbortController()
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((frame, agy) => agy.reply(frame, { stopReason: 'end_turn' })),
    )
    const readVersion = async () => {
      controller.abort()
      return '1.5.28'
    }
    await expect(
      streamAntigravity(baseRequest(spawnImpl, { readVersion }), {
        onDelta: () => {},
        signal: controller.signal,
      }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    expect(children).toHaveLength(0)
  })

  it('never sends a prompt when aborted during the handshake', async () => {
    const controller = new AbortController()
    const { spawnImpl, children } = fakeSpawn((agy) => {
      agy.onFrame = (frame) => {
        if (frame.method === 'initialize') agy.reply(frame, {})
        else if (frame.method === 'session/new') {
          controller.abort()
          agy.reply(frame, SESSION_RESULT)
        } else if (frame.method === 'session/prompt') agy.reply(frame, { stopReason: 'end_turn' })
      }
    })
    await expect(
      streamAntigravity(baseRequest(spawnImpl), { onDelta: () => {}, signal: controller.signal }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    expect(children[0]!.received.map((f) => f.method)).not.toContain('session/prompt')
  })

  it('sends session/cancel on abort', async () => {
    const controller = new AbortController()
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((frame, agy) => {
        const original = agy.onFrame
        agy.onFrame = (f, a) => {
          if (f.method === 'session/cancel') a.reply(frame, { stopReason: 'cancelled' })
          else original(f, a)
        }
        controller.abort()
      }),
    )
    await expect(
      streamAntigravity(baseRequest(spawnImpl), { onDelta: () => {}, signal: controller.signal }),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
    expect(children[0]!.received.find((f) => f.method === 'session/cancel')?.params).toEqual({
      sessionId: 'sess-1',
    })
  })
})

describe('ANTIGRAVITY_TERMS_NOTICE', () => {
  it('is one English line covering confidentiality, review/training and age', () => {
    expect(ANTIGRAVITY_TERMS_NOTICE).not.toMatch(/\n/)
    expect(ANTIGRAVITY_TERMS_NOTICE).toMatch(/confidential/i)
    expect(ANTIGRAVITY_TERMS_NOTICE).toMatch(/review/i)
    expect(ANTIGRAVITY_TERMS_NOTICE).toMatch(/Google account/)
    expect(ANTIGRAVITY_TERMS_NOTICE).toMatch(/18/)
    expect(ANTIGRAVITY_TERMS_NOTICE).not.toMatch(/telemetry/i)
  })
})
