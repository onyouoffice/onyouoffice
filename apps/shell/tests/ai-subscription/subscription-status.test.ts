// Ported from the earlier agent panel work. Status comes only from the tools'
// own status commands; every command here is a fake.
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { spawn } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { runSubscriptionProcess } from '../../src/main/ai-subscription/subscription-process'
import {
  chatGptStatus,
  readSubscriptionStatus,
} from '../../src/main/ai-subscription/subscription-status'

vi.mock('node:child_process', async (load) => ({
  ...(await load<typeof import('node:child_process')>()),
  spawn: vi.fn(),
}))

describe('subscription status', () => {
  it('takes Claude plan details from its status command and drops other fields', async () => {
    const run = vi.fn().mockResolvedValue({
      code: 0,
      output: JSON.stringify({
        loggedIn: true,
        authMethod: 'claude.ai',
        apiProvider: 'firstParty',
        subscriptionType: 'max',
        email: 'emma.collins@example.test',
        organization: 'private',
      }),
    })
    await expect(readSubscriptionStatus('claude-plan', '/bin/claude', run)).resolves.toEqual({
      state: 'connected',
      plan: 'Claude Max',
      email: 'emma.collins@example.test',
    })
    expect(run).toHaveBeenCalledExactlyOnceWith('/bin/claude', ['auth', 'status', '--json'])
  })

  it('reports a Claude API key or another provider as not a plan', async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce({
        code: 0,
        output: JSON.stringify({ loggedIn: true, authMethod: 'api_key' }),
      })
      .mockResolvedValueOnce({
        code: 0,
        output: JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'bedrock' }),
      })
      .mockResolvedValueOnce({ code: 1, output: JSON.stringify({ loggedIn: false }) })
      .mockResolvedValueOnce({ code: 1, output: 'unknown command' })
    for (const expected of ['metered', 'metered', 'signed-out', 'error']) {
      await expect(readSubscriptionStatus('claude-plan', '/bin/claude', run)).resolves.toEqual({
        state: expected,
      })
    }
  })

  it('distinguishes ChatGPT, signed-out, and pay-as-you-go status', async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce({ code: 0, output: 'Logged in using ChatGPT\n' })
      .mockResolvedValueOnce({ code: 1, output: 'Not logged in\n' })
      .mockResolvedValueOnce({ code: 0, output: 'Logged in using an API key\n' })
      .mockResolvedValueOnce({ code: 1, output: 'Permission denied\n' })
    for (const expected of ['connected', 'signed-out', 'metered', 'error']) {
      await expect(readSubscriptionStatus('codex', '/bin/codex', run)).resolves.toEqual({
        state: expected,
      })
    }
    expect(run).toHaveBeenCalledWith('/bin/codex', ['login', 'status'])
  })

  it('reduces a Codex account to plan and a plausible email', () => {
    expect(chatGptStatus({ type: 'chatgpt', planType: 'PLUS', email: 'a@b.test' })).toEqual({
      state: 'connected',
      plan: 'ChatGPT Plus',
      email: 'a@b.test',
    })
    expect(chatGptStatus({ type: 'chatgpt', planType: 'mystery', email: 'no email' })).toEqual({
      state: 'connected',
    })
    expect(chatGptStatus({ type: 'apiKey' })).toEqual({ state: 'metered' })
  })
})

it('uses a shell-free child process to read status and keeps the raw output inside', async () => {
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  vi.mocked(spawn).mockReturnValueOnce(child as unknown as ReturnType<typeof spawn>)
  const env = { PATH: '/usr/bin' }
  const result = readSubscriptionStatus('claude-plan', '/bin/claude', (file, args) =>
    runSubscriptionProcess(file, args, new AbortController().signal, { env, stdoutOnly: true }),
  )
  child.stdout.write(JSON.stringify({ loggedIn: false, organization: 'private' }))
  child.emit('close', 1)
  await expect(result).resolves.toEqual({ state: 'signed-out' })
  expect(spawn).toHaveBeenCalledWith(
    '/bin/claude',
    ['auth', 'status', '--json'],
    expect.objectContaining({ env, stdio: ['ignore', 'pipe', 'pipe'] }),
  )
  expect(vi.mocked(spawn).mock.calls[0]![2]).not.toHaveProperty('shell')
})
