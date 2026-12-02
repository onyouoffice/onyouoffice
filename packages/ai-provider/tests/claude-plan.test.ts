import { mkdtemp, mkdir, rm, writeFile, chmod } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AgentToolDef } from '@genoffice/agent-core'
import {
  buildClaudePlanPrompt,
  claudePlanModelArg,
  claudePlanOutputSchema,
  claudePlanTurnArgs,
  parseClaudeAuthStatus,
  parseClaudePlanResult,
  resolveClaudeCliPath,
  scrubClaudePlanEnv,
  throwIfClaudePlanImages,
} from '../src/claude-plan'
import { AI_PROVIDERS, chatProviderConfigured, providerUsesCli } from '../src/providers'
import { AI_PROVIDER_ADAPTERS } from '../src/registry'

const tools: AgentToolDef[] = [
  {
    name: 'insert_content',
    description: 'Insert new content',
    inputSchema: {
      type: 'object',
      properties: { html: { type: 'string' }, afterBlockIndex: { type: 'integer' } },
      required: ['html'],
    },
  },
  {
    name: 'read_blocks',
    description: 'Read blocks',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
]

function resultJson(extra: Record<string, unknown>): string {
  return JSON.stringify({ type: 'result', subtype: 'success', is_error: false, ...extra })
}

describe('Claude plan bridge', () => {
  it('builds a print-mode turn with the CLI tools, MCP, settings and sessions off', () => {
    const args = claudePlanTurnArgs('claude-haiku-5-5', tools)
    expect(args[0]).toBe('-p')
    expect(
      args.slice(args.indexOf('--output-format'), args.indexOf('--output-format') + 2),
    ).toEqual(['--output-format', 'json'])
    // strict: an empty --tools list, not an allow list
    expect(args.slice(args.indexOf('--tools'), args.indexOf('--tools') + 2)).toEqual([
      '--tools',
      '',
    ])
    expect(args).not.toContain('--allowedTools')
    expect(
      args.slice(args.indexOf('--setting-sources'), args.indexOf('--setting-sources') + 2),
    ).toEqual(['--setting-sources', ''])
    expect(args).toContain('--strict-mcp-config')
    expect(args).not.toContain('--mcp-config')
    expect(args).toContain('--no-session-persistence')
    expect(args.slice(args.indexOf('--model'), args.indexOf('--model') + 2)).toEqual([
      '--model',
      'claude-haiku-5-5',
    ])
    // minimal mode never reads the stored sign-in; permission bypasses are not ours to set
    expect(args).not.toContain('--bare')
    expect(args.some((arg) => arg.includes('skip-permissions'))).toBe(false)
    const schema = JSON.parse(args[args.indexOf('--json-schema') + 1]!) as Record<string, unknown>
    expect(schema).toEqual(claudePlanOutputSchema(tools))
  })

  it('keeps the conversation out of the arguments', () => {
    const prompt = buildClaudePlanPrompt(
      'SYSTEM-MARKER',
      [{ role: 'user', text: 'USER-MARKER' }],
      tools,
      4096,
    )
    expect(prompt).toContain('SYSTEM-MARKER')
    expect(prompt).toContain('USER-MARKER')
    expect(prompt).toContain('insert_content')
    expect(prompt).not.toContain('Codex')
    const args = claudePlanTurnArgs('', tools).join('\n')
    expect(args).not.toContain('SYSTEM-MARKER')
    expect(args).not.toContain('USER-MARKER')
  })

  it('falls back to Sonnet 5.5, runs saved aliases as exact ids and refuses a flag', () => {
    expect(claudePlanModelArg('')).toBe('claude-sonnet-5-5')
    // family aliases saved before 2026-11 run the model their label names
    expect(claudePlanModelArg(' opus ')).toBe('claude-opus-5-5')
    expect(claudePlanModelArg('sonnet')).toBe('claude-sonnet-5-5')
    expect(claudePlanModelArg('haiku')).toBe('claude-haiku-5-5')
    expect(claudePlanModelArg('claude-fable-5-2')).toBe('claude-fable-5-2')
    expect(claudePlanModelArg('claude-sonnet-4-6[1m]')).toBe('claude-sonnet-4-6[1m]')
    expect(() => claudePlanModelArg('--dangerously-skip-permissions')).toThrow('valid model')
    expect(() => claudePlanModelArg('a b')).toThrow('valid model')
  })

  it('passes a schema without a top-level $schema and with the tool names', () => {
    const schema = claudePlanOutputSchema(tools)
    expect(schema).not.toHaveProperty('$schema')
    expect(schema.required).toEqual(['text', 'toolCalls'])
    expect(JSON.stringify(schema)).toContain('"enum":["insert_content","read_blocks"]')
    expect(JSON.stringify(claudePlanOutputSchema([]))).toContain('"maxItems":0')
  })

  it('removes the variables that would leave the subscription and keeps the rest', () => {
    const env = scrubClaudePlanEnv({
      PATH: '/usr/bin',
      HOME: '/home/u',
      HTTPS_PROXY: 'http://proxy:8080',
      CLAUDE_CONFIG_DIR: '/home/u/.config/claude',
      CLAUDE_CODE_CLIENT_CERT: '/home/u/cert.pem',
      ANTHROPIC_API_KEY: 'x',
      ANTHROPIC_AUTH_TOKEN: 'x',
      ANTHROPIC_BASE_URL: 'https://gateway.example',
      ANTHROPIC_CUSTOM_HEADERS: 'X: y',
      ANTHROPIC_MODEL: 'other',
      ANTHROPIC_DEFAULT_SONNET_MODEL: 'other',
      ANTHROPIC_VERTEX_PROJECT_ID: 'p',
      ANTHROPIC_FOUNDRY_API_KEY: 'x',
      anthropic_api_key: 'lowercase on Windows',
      CLAUDE_CODE_USE_BEDROCK: '1',
      CLAUDE_CODE_USE_VERTEX: '1',
      CLAUDE_CODE_USE_FOUNDRY: '1',
      CLAUDE_CODE_SKIP_BEDROCK_AUTH: '1',
      CLAUDE_CODE_OAUTH_TOKEN: 'x',
      CLAUDE_CODE_SIMPLE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDECODE: '1',
      AWS_BEARER_TOKEN_BEDROCK: 'x',
    })
    expect(env).toEqual({
      PATH: '/usr/bin',
      HOME: '/home/u',
      HTTPS_PROXY: 'http://proxy:8080',
      CLAUDE_CONFIG_DIR: '/home/u/.config/claude',
      CLAUDE_CODE_CLIENT_CERT: '/home/u/cert.pem',
    })
  })

  it('accepts only a claude.ai sign-in against the first-party API', () => {
    const status = (value: Record<string, unknown>) => parseClaudeAuthStatus(JSON.stringify(value))
    expect(
      status({
        loggedIn: true,
        authMethod: 'claude.ai',
        apiProvider: 'firstParty',
        email: 'emma.collins@example.com',
        subscriptionType: 'pro',
      }),
    ).toEqual({ ok: true })
    expect(status({ loggedIn: true, authMethod: 'claude.ai' })).toEqual({ ok: true })
    expect(status({ loggedIn: false, authMethod: 'none' })).toEqual({
      ok: false,
      reason: 'signed-out',
    })
    for (const authMethod of ['api_key', 'oauth_token', 'api_key_helper', 'third_party']) {
      expect(status({ loggedIn: true, authMethod, apiProvider: 'firstParty' })).toEqual({
        ok: false,
        reason: 'not-subscription',
      })
    }
    expect(status({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'bedrock' })).toEqual({
      ok: false,
      reason: 'not-subscription',
    })
    expect(parseClaudeAuthStatus('Not logged in')).toEqual({ ok: false, reason: 'unreadable' })
    expect(parseClaudeAuthStatus('')).toEqual({ ok: false, reason: 'unreadable' })
  })

  it('reads text, tool calls and usage from structured_output', () => {
    const turn = parseClaudePlanResult(
      resultJson({
        result: 'ignored prose',
        structured_output: {
          text: 'Adding the heading.',
          toolCalls: [
            { id: 'call_1', name: 'insert_content', inputJson: '{"html":"<h1>A</h1>"}' },
            { id: '', name: 'read_blocks', inputJson: '{}' },
          ],
        },
        usage: {
          input_tokens: 2,
          cache_creation_input_tokens: 100,
          cache_read_input_tokens: 10,
          output_tokens: 40,
        },
      }),
      tools,
    )
    expect(turn.text).toBe('Adding the heading.')
    expect(turn.toolCalls[0]).toEqual({
      id: 'call_1',
      name: 'insert_content',
      input: { html: '<h1>A</h1>' },
    })
    expect(turn.toolCalls[1]!.name).toBe('read_blocks')
    expect(turn.toolCalls[1]!.id).not.toBe('')
    expect(turn.usage).toEqual({
      inputTokens: 112,
      outputTokens: 40,
      cacheReadTokens: 10,
      cacheWriteTokens: 100,
    })
  })

  it('keeps invalid tool input as an inputError for the agent loop to retry', () => {
    const turn = parseClaudePlanResult(
      resultJson({
        structured_output: {
          text: '',
          toolCalls: [{ id: 'c', name: 'insert_content', inputJson: '{not json' }],
        },
      }),
      tools,
    )
    expect(turn.toolCalls[0]!.inputError).toBeTruthy()
  })

  it('fails clearly instead of treating prose as an answer', () => {
    expect(() => parseClaudePlanResult(resultJson({ result: 'plain text only' }), tools)).toThrow(
      'no structured output',
    )
    expect(() => parseClaudePlanResult('', tools)).toThrow('no readable result')
    expect(() => parseClaudePlanResult('not json', tools, 'boom')).toThrow('boom')
    expect(() =>
      parseClaudePlanResult(resultJson({ structured_output: { text: '', toolCalls: [] } }), tools),
    ).toThrow('Claude plan returned no content')
    expect(() =>
      parseClaudePlanResult(
        resultJson({
          structured_output: {
            text: '',
            toolCalls: [{ id: 'c', name: 'run_shell', inputJson: '{}' }],
          },
        }),
        tools,
      ),
    ).toThrow('Claude plan requested an unknown tool: run_shell')
  })

  it('reports CLI errors, and a signed-out CLI with the sign-in command', () => {
    expect(() =>
      parseClaudePlanResult(
        JSON.stringify({
          type: 'result',
          subtype: 'error_during_execution',
          is_error: true,
          result: 'Usage limit reached',
        }),
        tools,
      ),
    ).toThrow('Claude plan: Usage limit reached')
    expect(() =>
      parseClaudePlanResult(
        JSON.stringify({
          type: 'result',
          subtype: 'success',
          is_error: true,
          result: 'Not logged in · Please run /login',
        }),
        tools,
      ),
    ).toThrow('Settings › Models')
  })

  it('never words an error with the CLI product name', () => {
    for (const run of [
      () => parseClaudePlanResult('', tools),
      () => parseClaudePlanResult(resultJson({}), tools),
      () => claudePlanModelArg('-x'),
      () =>
        parseClaudePlanResult(
          JSON.stringify({ type: 'result', is_error: true, result: 'Claude Code hit a limit' }),
          tools,
        ),
      () => parseClaudePlanResult('garbage', tools, 'Claude Code crashed'),
      () =>
        throwIfClaudePlanImages([
          { role: 'user', text: '', images: [{ base64: '', mime: 'image/png' }] },
        ]),
    ]) {
      let message = ''
      try {
        run()
      } catch (error) {
        message = (error as Error).message
      }
      expect(message).not.toBe('')
      expect(message).not.toMatch(/Claude Code|Codex/)
    }
  })

  it('rejects images instead of dropping them', () => {
    expect(() =>
      throwIfClaudePlanImages([
        { role: 'user', text: 'what is this', images: [{ base64: 'AAAA', mime: 'image/png' }] },
      ]),
    ).toThrow('cannot read images')
    expect(() => throwIfClaudePlanImages([{ role: 'user', text: 'hello' }])).not.toThrow()
  })

  it('finds the CLI on PATH, in the native install location, or at the set path', async () => {
    const root = await mkdtemp(join(tmpdir(), 'claude-plan-resolve-'))
    try {
      const onPath = join(root, 'bin')
      const home = join(root, 'home')
      const native = join(home, '.local', 'bin')
      const custom = join(root, 'custom')
      for (const directory of [onPath, native, custom]) {
        await mkdir(directory, { recursive: true })
        await writeFile(join(directory, 'claude'), '')
        await chmod(join(directory, 'claude'), 0o755)
        await writeFile(join(directory, 'claude.exe'), '')
      }
      // Unix: PATH first, then ~/.local/bin for a GUI launch with a thin PATH
      await expect(
        resolveClaudeCliPath('', { platform: 'linux', env: { PATH: onPath, HOME: home } }),
      ).resolves.toBe(join(onPath, 'claude'))
      await expect(
        resolveClaudeCliPath('', { platform: 'darwin', env: { PATH: '', HOME: home } }),
      ).resolves.toBe(join(native, 'claude'))
      // a set file or directory wins; a stale one falls back to discovery
      await expect(
        resolveClaudeCliPath(join(custom, 'claude'), { platform: 'linux', env: { PATH: onPath } }),
      ).resolves.toBe(join(custom, 'claude'))
      await expect(
        resolveClaudeCliPath(custom, { platform: 'linux', env: { PATH: onPath } }),
      ).resolves.toBe(join(custom, 'claude'))
      await expect(
        resolveClaudeCliPath(join(root, 'gone', 'claude'), {
          platform: 'linux',
          env: { PATH: onPath },
        }),
      ).resolves.toBe(join(onPath, 'claude'))
      // a bare command resolves at spawn time
      await expect(resolveClaudeCliPath('claude', { platform: 'linux', env: {} })).resolves.toBe(
        'claude',
      )
      // Windows: claude.exe under %USERPROFILE%\.local\bin
      await expect(
        resolveClaudeCliPath('', { platform: 'win32', env: { USERPROFILE: home } }),
      ).resolves.toBe(join(native, 'claude.exe'))
      await expect(
        resolveClaudeCliPath('', {
          platform: 'linux',
          env: { PATH: join(root, 'empty'), HOME: join(root, 'nobody') },
        }),
      ).rejects.toThrow('was not found')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('is registered as a CLI provider with no key, no vision and no default model', () => {
    const meta = AI_PROVIDERS.find((entry) => entry.id === 'claude-plan')!
    expect(meta.label).toBe('Claude plan')
    expect(meta.needsCliPath).toBe(true)
    // an empty default keeps it out of the model chip until the user sets it up
    expect(meta.defaultModel).toBe('')
    expect(meta.models).toEqual([
      'claude-sonnet-5-5',
      'claude-opus-5-5',
      'claude-fable-5-2',
      'claude-haiku-5-5',
    ])
    expect(providerUsesCli('claude-plan')).toBe(true)
    expect(providerUsesCli('codex')).toBe(true)
    expect(providerUsesCli('anthropic')).toBe(false)
    expect(chatProviderConfigured(meta, { apiKey: '', model: '' })).toBe(true)
    const adapter = AI_PROVIDER_ADAPTERS['claude-plan']
    expect(adapter.capabilities).toEqual({ auth: 'claude-subscription', vision: false })
    expect(adapter.resolveEndpoint({ apiKey: '', model: 'opus' })).toEqual({
      protocol: 'claude-plan',
      baseUrl: '',
    })
  })
})
