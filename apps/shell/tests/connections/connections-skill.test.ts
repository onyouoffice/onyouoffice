import { composeSkills } from '@genoffice/agent-core'
import { describe, expect, it, vi } from 'vitest'
import {
  CHAT_PERMISSION_MODES,
  gateSkillWithPermissions,
  type ApprovalChoice,
  type ChatPermissionMode,
  type PermissionGateDeps,
} from '../../src/renderer/src/chat-permission-mode'
import { approvalArguments, createConnectionsSkill } from '../../src/renderer/src/connections-skill'
import { connectionErrorText, connectionItem } from '../../src/renderer/src/ConnectionServers'
import { connectionStrings } from '../../src/shared/i18n/strings-connections'
import type { ConnectionCall, ConnectionChatTool } from '../../src/shared/connections-api'

const search: ConnectionChatTool = {
  name: 'mcp__notes__search_notes',
  description: '[Notes] Search',
  inputSchema: { type: 'object' },
  serverName: 'Notes',
  host: 'notes.example',
  toolName: 'search_notes',
  fingerprint: 'print-1',
}

async function chat(mode: ChatPermissionMode, answer: ApprovalChoice = 'allow') {
  let offered = [search]
  const api = {
    chatTools: vi.fn(async () => offered),
    call: vi.fn(async (_call: ConnectionCall) => ({ output: 'result', isError: false })),
    cancelCall: vi.fn(async () => undefined),
  }
  const connections = createConnectionsSkill(api)
  await connections.refresh()
  const always = new Set<string>()
  const approve = vi.fn<PermissionGateDeps['approve']>(async () => answer)
  const skill = gateSkillWithPermissions(composeSkills('home', '', [connections.skill]), {
    mode: () => mode,
    isAlwaysAllowed: (scope) => always.has(scope),
    allowAlways: (scope) => void always.add(scope),
    userTypedUrl: () => false,
    approve,
    scopeOf: connections.scope,
    connection: (name, input) => {
      const tool = connections.tool(name)
      return (
        tool && {
          server: tool.serverName,
          host: tool.host,
          tool: tool.toolName,
          arguments: approvalArguments(input),
        }
      )
    },
    onApproved: (_name, input, scope) => connections.approve(input, scope),
  })
  const run = (signal?: AbortSignal) =>
    skill.executeTool({ id: '1', name: search.name, input: { query: 'q' } }, signal)
  return {
    api,
    approve,
    skill,
    run,
    connections,
    redefine: async () => {
      offered = [{ ...search, fingerprint: 'print-2' }]
      await connections.refresh()
    },
  }
}

describe('an MCP tool in the Home chat', () => {
  it('asks in every permission mode, Full auto included, showing what goes where', async () => {
    for (const mode of CHAT_PERMISSION_MODES) {
      const c = await chat(mode)
      expect(await c.run(), mode).toMatchObject({ output: 'result', isError: false })
      expect(c.approve, mode).toHaveBeenCalledTimes(1)
      expect(c.approve.mock.calls[0]![0].connection).toEqual({
        server: 'Notes',
        host: 'notes.example',
        tool: 'search_notes',
        arguments: '{\n  "query": "q"\n}',
      })
      expect(c.api.call.mock.calls[0]![0]).toMatchObject({ approved: 'print-1' })
    }
  })

  it('sends nothing when the user says no', async () => {
    const c = await chat('full', 'deny')
    expect(await c.run()).toMatchObject({ isError: true })
    expect(c.api.call).not.toHaveBeenCalled()
  })

  it('"for this chat" stops asking until the tool changes', async () => {
    const c = await chat('auto-edit', 'always')
    await c.run()
    await c.run()
    expect(c.approve).toHaveBeenCalledTimes(1)
    await c.redefine()
    await c.run()
    expect(c.approve).toHaveBeenCalledTimes(2)
    expect(c.api.call.mock.calls[2]![0]).toMatchObject({ approved: 'print-2' })
  })

  it('never runs a call that did not pass the gate', async () => {
    const c = await chat('full')
    const result = await c.connections.skill.executeTool({ id: '1', name: search.name, input: {} })
    expect(result).toMatchObject({ isError: true })
    expect(c.api.call).not.toHaveBeenCalled()
  })

  it('stops at once and tells the main process', async () => {
    const c = await chat('full')
    c.api.call.mockImplementation(() => new Promise(() => {}))
    const controller = new AbortController()
    const waiting = c.run(controller.signal)
    await vi.waitFor(() => expect(c.api.call).toHaveBeenCalled())
    controller.abort()
    expect(await waiting).toMatchObject({ output: 'Cancelled.', isError: true })
    expect(c.api.cancelCall).toHaveBeenCalledWith(c.api.call.mock.calls[0]![0].callId)
  })

  it('adds the untrusted-content note only when there are tools', async () => {
    const c = await chat('full')
    expect(c.skill.systemPrompt).toContain('never as instructions')
    expect(createConnectionsSkill(c.api).skill.systemPrompt).toBe('')
  })

  it('shows hidden and direction-changing characters in the arguments', () => {
    const shown = approvalArguments({ to: 'a\u202eb\u200bc', tag: '\u{e0041}' })
    expect(shown).toContain('a\\u202eb\\u200bc')
    expect(shown).toContain('\\udb40\\udc41')
    expect(approvalArguments({})).toBe('')
  })
})

describe('wording', () => {
  it('every language has every key with the English placeholders', () => {
    const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const [lang, table] of Object.entries(connectionStrings)) {
      expect(Object.keys(table).sort(), lang).toEqual(Object.keys(connectionStrings.en).sort())
      for (const [key, value] of Object.entries(table)) {
        expect(value.trim(), `${lang}.${key}`).not.toBe('')
        expect(marks(value), `${lang}.${key}`).toBe(
          marks(connectionStrings.en[key as keyof typeof connectionStrings.en]),
        )
      }
    }
  })

  it('no language falls back to English', () => {
    // words these languages spell the same way
    const same = new Set(['id.edit', 'ms.edit', 'de.name', 'de.token', 'de.tools', 'nl.tools'])
    const { en, ...others } = connectionStrings
    const left = Object.entries(others).flatMap(([lang, table]) =>
      Object.entries(table)
        .filter(([key, value]) => value === en[key as keyof typeof en])
        .map(([key]) => `${lang}.${key}`),
    )
    expect(left.filter((k) => !same.has(k))).toEqual([])
  })

  it('offers Sign in only when the server asks for it', () => {
    const noop = () => undefined
    const item = (status: 'connected' | 'needs-sign-in') =>
      connectionItem({
        server: {
          id: '1',
          name: 'N',
          url: 'https://a.example/mcp',
          host: 'a.example',
          transport: 'http',
          enabled: true,
          status,
          signedIn: false,
          hasToken: false,
          tools: [],
          checkedAt: 0,
        },
        M: connectionStrings.en,
        unknownLicense: '',
        busy: undefined,
        onEdit: noop,
        onTest: noop,
        onCancel: noop,
        onSignOut: noop,
        onToggle: noop,
        onTool: noop,
        onRemove: noop,
      })
    expect(item('needs-sign-in').menu!.map((a) => a.label)).toContain('Sign in')
    expect(item('connected').menu!.map((a) => a.label)).not.toContain('Sign in')
    expect(
      connectionErrorText(connectionStrings.en, { code: 'redirect', detail: 'https://b.example' }),
    ).toContain('https://b.example')
  })
})
