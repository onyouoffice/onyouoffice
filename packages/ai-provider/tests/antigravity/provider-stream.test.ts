import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AgentMessage, AgentToolCall, AgentToolDef } from '@genoffice/agent-core'
import { chatForProvider } from '../../src/chat'
import { streamForProvider } from '../../src/stream'
import { isAntigravityError } from '../../src/antigravity/errors'
import { liveAgyProcessCount } from '../../src/antigravity/cli'
import {
  antigravityPrompt,
  latestUserImages,
  streamAntigravityStep,
} from '../../src/antigravity/provider-stream'
import type { StreamCallbacks } from '../../src/protocols/shared'
import {
  fakeAgyBinary,
  fakeSpawn,
  readVersionOk,
  SESSION_RESULT,
  type FakeAgy,
  type RpcFrame,
} from './fake-agy'

const TOOLS: AgentToolDef[] = [
  {
    name: 'insert_text',
    description: 'Insert text',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } } },
  },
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

function update(agy: FakeAgy, payload: Record<string, unknown>): void {
  agy.send({ method: 'session/update', params: { sessionId: 'sess-1', update: payload } })
}

/** Standard handshake; `onPrompt` drives the turn and `onCancel` answers session/cancel. */
function scriptedAgy(
  onPrompt: (frame: RpcFrame, agy: FakeAgy) => void | Promise<void>,
  onCancel?: (prompt: RpcFrame, agy: FakeAgy) => void,
) {
  return (agy: FakeAgy) => {
    let prompt: RpcFrame | undefined
    agy.onFrame = (frame) => {
      if (frame.method === 'initialize') agy.reply(frame, { protocolVersion: 1 })
      else if (frame.method === 'session/new') agy.reply(frame, SESSION_RESULT)
      else if (frame.method === 'session/set_config_option') agy.reply(frame, {})
      else if (frame.method === 'session/prompt') {
        prompt = frame
        void onPrompt(frame, agy)
      } else if (frame.method === 'session/cancel' && prompt) onCancel?.(prompt, agy)
    }
  }
}

function callbacks(extra: Partial<StreamCallbacks> = {}) {
  const deltas: string[] = []
  const calls: AgentToolCall[] = []
  const stops: string[] = []
  const cb: StreamCallbacks = {
    onDelta: (t) => deltas.push(t),
    onToolCall: (c) => calls.push(c),
    onStopReason: (r) => stops.push(r),
    sessionId: 'chat-session-1',
    signal: new AbortController().signal,
    ...extra,
  }
  return { cb, deltas, calls, stops }
}

const config = () => ({ apiKey: '', model: 'model-beta', cliPath: bin.path })
const deps = (spawnImpl: unknown) => ({
  readVersion: readVersionOk,
  spawnImpl: spawnImpl as any,
  killGroup: () => {},
})

describe('chat-only enforcement', () => {
  it('refuses a step without a chat session before launching agy', async () => {
    const { spawnImpl, children } = fakeSpawn(() => {})
    const { cb } = callbacks({ sessionId: undefined })
    await expect(
      streamAntigravityStep(
        config(),
        '',
        [{ role: 'user', text: 'hi' }],
        TOOLS,
        1024,
        cb,
        deps(spawnImpl),
      ),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'chat-only'))
    expect(children).toHaveLength(0)
  })

  it('streamForProvider routes antigravity to the step and refuses headless callers', async () => {
    const { cb } = callbacks({ sessionId: undefined })
    await expect(
      streamForProvider('antigravity', config(), '', [{ role: 'user', text: 'hi' }], [], 256, cb),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'chat-only'))
  })

  it('chatForProvider rejects antigravity immediately', async () => {
    await expect(chatForProvider('antigravity', config(), 'sys', 'ping')).rejects.toSatisfy(
      (e: unknown) =>
        isAntigravityError(e, 'chat-only') &&
        /interactive chat turns only/.test((e as Error).message),
    )
  })
})

describe('streamAntigravityStep', () => {
  it.each(['medium', 'max', undefined])(
    'sends a supported Neon effort after model selection (%s)',
    async (level) => {
      const { spawnImpl, children } = fakeSpawn(
        scriptedAgy((frame, agy) => {
          update(agy, {
            sessionUpdate: 'agent_message_chunk',
            content: { type: 'text', text: 'Hi' },
          })
          agy.reply(frame, { stopReason: 'end_turn' })
        }),
      )
      const model = 'gemini-4-neon'
      await streamAntigravityStep(
        { ...config(), model, thinking: level ? { [model]: level } : undefined },
        '',
        [{ role: 'user', text: 'hi' }],
        [],
        256,
        callbacks().cb,
        deps(spawnImpl),
      )
      const picks = children[0]!.received
        .filter((f) => f.method === 'session/set_config_option')
        .map((f) => [f.params.configId, f.params.value])
      expect(picks).toEqual([
        ['model', model],
        ...(level === 'medium' ? [['thought_level', level]] : []),
      ])
    },
  )

  it('streams a text-only step with the system prompt appended', async () => {
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((frame, agy) => {
        update(agy, {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'Hello' },
        })
        agy.reply(frame, { stopReason: 'end_turn' })
      }),
    )
    const { cb, deltas, calls, stops } = callbacks()
    await streamAntigravityStep(
      config(),
      'Be brief.',
      [{ role: 'user', text: 'Say hi' }],
      TOOLS,
      1024,
      cb,
      deps(spawnImpl),
    )
    expect(deltas).toEqual(['Hello'])
    expect(calls).toEqual([])
    expect(stops).toEqual(['end_turn'])
    const agy = children[0]!
    const sessionNew = agy.received.find((f) => f.method === 'session/new')!
    expect(sessionNew.params._meta).toEqual({
      antigravity: { systemPrompt: { append: 'Be brief.' } },
    })
    const prompt = agy.received.find((f) => f.method === 'session/prompt')!
    expect(prompt.params.prompt).toEqual([{ type: 'text', text: 'Say hi' }])
  })

  it('hands a panel tool call to the AgentLoop and ends the step cleanly', async () => {
    let mcpSettled: 'pending' | 'rejected' | 'answered' = 'pending'
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy(
        async (_frame, agy) => {
          const { readFile } = await import('node:fs/promises')
          const cfg = JSON.parse(
            await readFile(join(geminiDirOf(agy), 'config', 'mcp_config.json'), 'utf8'),
          )
          const server = cfg.mcpServers.onyouoffice_panel
          update(agy, {
            sessionUpdate: 'agent_message_chunk',
            content: { type: 'text', text: 'Inserting. ' },
          })
          update(agy, {
            sessionUpdate: 'tool_call',
            toolCallId: 'tc1',
            name: 'mcp_onyouoffice_panel_insert_text',
            status: 'pending',
          })
          // agy waits on this reply; the step must not.
          void fetch(server.serverUrl, {
            method: 'POST',
            headers: { ...server.headers, 'content-type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'tools/call',
              params: { name: 'insert_text', arguments: { text: 'Hi' } },
            }),
          }).then(
            () => {
              mcpSettled = 'answered'
            },
            () => {
              mcpSettled = 'rejected'
            },
          )
        },
        (prompt, agy) => {
          // text that arrives after the hand-off belongs to no step
          update(agy, {
            sessionUpdate: 'agent_message_chunk',
            content: { type: 'text', text: 'late' },
          })
          agy.reply(prompt, { stopReason: 'cancelled' })
        },
      ),
    )
    const { cb, deltas, calls, stops } = callbacks()
    const killGroup = vi.fn()
    await streamAntigravityStep(
      config(),
      '',
      [{ role: 'user', text: 'Insert Hi' }],
      TOOLS,
      1024,
      cb,
      {
        ...deps(spawnImpl),
        killGroup,
      },
    )

    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ name: 'insert_text', input: { text: 'Hi' } })
    expect(calls[0]!.id).toMatch(/^agy-[0-9a-f-]{36}$/)
    expect(deltas).toEqual(['Inserting. '])
    expect(stops).toEqual(['tool_use'])
    const agy = children[0]!
    expect(agy.received.find((f) => f.method === 'session/cancel')?.params).toEqual({
      sessionId: 'sess-1',
    })
    if (process.platform !== 'win32') expect(killGroup).toHaveBeenCalledWith(-agy.pid, 'SIGKILL')
    await expect(stat(geminiDirOf(agy))).rejects.toThrow()
    await vi.waitFor(() => expect(mcpSettled).toBe('rejected'))
    expect(liveAgyProcessCount()).toBe(0)
  })

  it('hands over parallel tool calls made in the same step, each with its own id', async () => {
    const { spawnImpl } = fakeSpawn(
      scriptedAgy(
        async (_frame, agy) => {
          const { readFile } = await import('node:fs/promises')
          const cfg = JSON.parse(
            await readFile(join(geminiDirOf(agy), 'config', 'mcp_config.json'), 'utf8'),
          )
          const server = cfg.mcpServers.onyouoffice_panel
          for (const text of ['one', 'two']) {
            void fetch(server.serverUrl, {
              method: 'POST',
              headers: { ...server.headers, 'content-type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: text,
                method: 'tools/call',
                params: { name: 'insert_text', arguments: { text } },
              }),
            }).catch(() => undefined)
          }
        },
        (prompt, agy) => {
          setTimeout(() => agy.reply(prompt, { stopReason: 'cancelled' }), 100)
        },
      ),
    )
    const { cb, calls, stops } = callbacks()
    await streamAntigravityStep(
      config(),
      '',
      [{ role: 'user', text: 'go' }],
      TOOLS,
      1024,
      cb,
      deps(spawnImpl),
    )
    expect(calls.map((c) => c.input.text).sort()).toEqual(['one', 'two'])
    expect(new Set(calls.map((c) => c.id)).size).toBe(2)
    expect(stops).toEqual(['tool_use'])
  })

  it('ends the step after the kill grace when agy ignores the cancel', async () => {
    const { spawnImpl } = fakeSpawn(
      scriptedAgy(async (_frame, agy) => {
        const { readFile } = await import('node:fs/promises')
        const cfg = JSON.parse(
          await readFile(join(geminiDirOf(agy), 'config', 'mcp_config.json'), 'utf8'),
        )
        const server = cfg.mcpServers.onyouoffice_panel
        void fetch(server.serverUrl, {
          method: 'POST',
          headers: { ...server.headers, 'content-type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'insert_text', arguments: {} },
          }),
        }).catch(() => undefined)
      }),
    )
    const { cb, calls, stops } = callbacks()
    await streamAntigravityStep(
      config(),
      '',
      [{ role: 'user', text: 'go' }],
      TOOLS,
      1024,
      cb,
      deps(spawnImpl),
    )
    expect(calls).toHaveLength(1)
    expect(stops).toEqual(['tool_use'])
  })

  it('replays earlier tool calls and results on the next step, with the latest user images', async () => {
    const { spawnImpl, children } = fakeSpawn(
      scriptedAgy((frame, agy) => {
        update(agy, {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: 'Done.' },
        })
        agy.reply(frame, { stopReason: 'end_turn' })
      }),
    )
    const messages: AgentMessage[] = [
      { role: 'user', text: 'Insert Hi', images: [{ base64: 'QUJD', mime: 'image/png' }] },
      {
        role: 'assistant',
        text: 'Inserting.',
        toolCalls: [{ id: 'agy-x', name: 'insert_text', input: { text: 'Hi' } }],
      },
      { role: 'tool', results: [{ id: 'agy-x', name: 'insert_text', output: 'inserted at 1:1' }] },
    ]
    const { cb, deltas, stops } = callbacks()
    await streamAntigravityStep(config(), '', messages, TOOLS, 1024, cb, deps(spawnImpl))
    expect(deltas).toEqual(['Done.'])
    expect(stops).toEqual(['end_turn'])
    const blocks = children[0]!.received.find((f) => f.method === 'session/prompt')!.params.prompt
    expect(blocks[0].type).toBe('text')
    expect(blocks[0].text).toContain('<tool_call id="agy-x" name="insert_text">\n{"text":"Hi"}')
    expect(blocks[0].text).toContain('<tool_result id="agy-x" name="insert_text">\ninserted at 1:1')
    expect(blocks[0].text).toMatch(/Continue from the latest tool results/)
    expect(blocks[1]).toEqual({ type: 'image', data: 'QUJD', mimeType: 'image/png' })
  })

  it('still reports a user abort as an abort', async () => {
    const controller = new AbortController()
    const { spawnImpl } = fakeSpawn(
      scriptedAgy(
        () => controller.abort(),
        (prompt, agy) => agy.reply(prompt, { stopReason: 'cancelled' }),
      ),
    )
    const { cb } = callbacks({ signal: controller.signal })
    await expect(
      streamAntigravityStep(
        config(),
        '',
        [{ role: 'user', text: 'go' }],
        TOOLS,
        1024,
        cb,
        deps(spawnImpl),
      ),
    ).rejects.toSatisfy((e: unknown) => isAntigravityError(e, 'aborted'))
  })
})

describe('prompt helpers', () => {
  it('passes a first turn through and takes images from the latest user message only', () => {
    expect(antigravityPrompt([{ role: 'user', text: 'plain' }])).toBe('plain')
    const messages: AgentMessage[] = [
      { role: 'user', text: 'a', images: [{ base64: 'OLD', mime: 'image/png' }] },
      { role: 'assistant', text: 'b' },
      { role: 'user', text: 'c', images: [{ base64: 'NEW', mime: 'image/jpeg' }] },
      { role: 'tool', results: [] },
    ]
    expect(latestUserImages(messages)).toEqual([{ data: 'NEW', mimeType: 'image/jpeg' }])
    expect(antigravityPrompt(messages.slice(0, 3))).toMatch(/Reply to the latest user message\.$/)
  })
})
