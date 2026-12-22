import { describe, expect, it, vi } from 'vitest'
import type { AgentSkill } from '@genoffice/agent-core'
import {
  CHAT_PERMISSION_MODES,
  approvalScope,
  CHAT_PERMISSION_STORAGE_KEY,
  classifyTool,
  createApprovalQueue,
  DEFAULT_CHAT_PERMISSION_MODE,
  gateDirectRoute,
  gateSkillWithPermissions,
  gateToolCall,
  loadChatPermissionMode,
  parseDroppedInternalPaths,
  PERMISSION_DENIED,
  PLAN_MODE_BLOCKED,
  PLAN_MODE_SYSTEM_HINT,
  permissionStrings,
  saveChatPermissionMode,
  type ApprovalChoice,
  type ChatPermissionMode,
} from '../src/renderer/src/chat-permission-mode'
import {
  directTargetAfterLookup,
  dropStillApplies,
  PINNED_TARGET_GONE,
  pinDocumentWork,
  pinnedTargetsOpen,
  pinWorkTargets,
} from '../src/renderer/src/KbAskPanel'
import type { WorkDocument } from '@genoffice/agent-core'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

describe('permission mode persistence', () => {
  it('defaults to auto-edit when nothing is stored', () => {
    expect(DEFAULT_CHAT_PERMISSION_MODE).toBe('auto-edit')
    expect(loadChatPermissionMode(memoryStorage())).toBe('auto-edit')
    expect(loadChatPermissionMode(null)).toBe('auto-edit')
  })

  it('round-trips every mode under onyou.chatPermissionMode', () => {
    expect(CHAT_PERMISSION_STORAGE_KEY).toBe('onyou.chatPermissionMode')
    for (const mode of CHAT_PERMISSION_MODES) {
      const storage = memoryStorage()
      saveChatPermissionMode(mode, storage)
      expect(storage.data.get('onyou.chatPermissionMode')).toBe(mode)
      expect(loadChatPermissionMode(storage)).toBe(mode)
    }
  })

  it('falls back to the default for an unknown value or a throwing storage', () => {
    expect(loadChatPermissionMode(memoryStorage({ [CHAT_PERMISSION_STORAGE_KEY]: 'yolo' }))).toBe(
      'auto-edit',
    )
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadChatPermissionMode(broken)).toBe('auto-edit')
    expect(() => saveChatPermissionMode('plan', broken)).not.toThrow()
  })

  it('has localized labels for all four modes', () => {
    expect(permissionStrings('en').modes.plan.label).toBe('Plan')
    expect(permissionStrings('en').modes['auto-edit'].label).toBe('Auto-edit')
    expect(permissionStrings('en').modes.full.label).toBe('Full auto')
    expect(permissionStrings('ko').modes.ask.label).toBe('묻고 실행')
    expect(permissionStrings('ko').modes.full.description).toBe('확인 없이 바로 실행')
    expect(permissionStrings('ja').modes.ask.label).toBe('確認する')
  })
})

describe('tool classification', () => {
  it('sorts the chat tools into read, edit and external', () => {
    expect(classifyTool('read_open_document')).toBe('read')
    expect(classifyTool('list_open_documents')).toBe('read')
    expect(classifyTool('search_knowledge_base')).toBe('read')
    expect(classifyTool('read_attachment')).toBe('read')
    expect(classifyTool('open_documents')).toBe('edit')
    expect(classifyTool('ask_document_ai')).toBe('edit')
    expect(classifyTool('create_document')).toBe('edit')
    expect(classifyTool('run_genoffice')).toBe('edit')
    expect(classifyTool('rename_open_document')).toBe('edit')
    expect(classifyTool('append_project_memory')).toBe('edit')
    expect(classifyTool('read_url')).toBe('external')
    expect(classifyTool('mcp__github__create_issue')).toBe('external')
  })

  it('treats an unlisted tool as external until it is listed', () => {
    expect(classifyTool('some_new_tool')).toBe('external')
  })
})

describe('gating decisions', () => {
  const gate = (
    mode: ChatPermissionMode,
    name: string,
    extra: { alwaysAllowed?: boolean; userTypedUrl?: boolean } = {},
  ) => gateToolCall({ mode, name, ...extra })

  it('runs read-only tools in every mode', () => {
    for (const mode of CHAT_PERMISSION_MODES) expect(gate(mode, 'read_open_document')).toBe('run')
  })

  it('plan: blocks document edits and changing MCP calls, even when always-allowed', () => {
    expect(gate('plan', 'open_documents')).toBe('block')
    expect(gate('plan', 'ask_document_ai')).toBe('block')
    expect(gate('plan', 'create_document', { alwaysAllowed: true })).toBe('block')
    expect(gate('plan', 'mcp__github__create_issue')).toBe('block')
    // reading is still planning
    expect(gate('plan', 'mcp__github__list_issues')).toBe('ask')
    expect(gate('plan', 'read_url', { userTypedUrl: true })).toBe('run')
    expect(gate('plan', 'read_url')).toBe('ask')
  })

  it('ask: asks before edits and every outside call, unless always-allowed', () => {
    expect(gate('ask', 'open_documents')).toBe('ask')
    expect(gate('ask', 'ask_document_ai')).toBe('ask')
    expect(gate('ask', 'read_url', { userTypedUrl: true })).toBe('ask')
    expect(gate('ask', 'mcp__x__do')).toBe('ask')
    expect(gate('ask', 'ask_document_ai', { alwaysAllowed: true })).toBe('run')
  })

  it('auto-edit: edits run, a typed URL reads, other outside calls ask', () => {
    expect(gate('auto-edit', 'open_documents')).toBe('run')
    expect(gate('auto-edit', 'ask_document_ai')).toBe('run')
    expect(gate('auto-edit', 'read_url', { userTypedUrl: true })).toBe('run')
    expect(gate('auto-edit', 'read_url')).toBe('ask')
    expect(gate('auto-edit', 'mcp__x__do')).toBe('ask')
    expect(gate('auto-edit', 'mcp__x__do', { alwaysAllowed: true })).toBe('run')
  })

  it('full: everything runs without a prompt, except a connected MCP server', () => {
    for (const name of ['open_documents', 'ask_document_ai', 'read_url'])
      expect(gate('full', name)).toBe('run')
    expect(gate('full', 'mcp__x__do')).toBe('ask')
    expect(gate('full', 'mcp__x__do', { alwaysAllowed: true })).toBe('run')
  })
})

describe('Direct Route gating', () => {
  it('plan bypasses the document AI; ask asks; auto-edit and full run', () => {
    expect(gateDirectRoute('plan')).toBe('bypass')
    expect(gateDirectRoute('plan', true)).toBe('bypass')
    expect(gateDirectRoute('ask')).toBe('ask')
    expect(gateDirectRoute('ask', true)).toBe('run')
    expect(gateDirectRoute('auto-edit')).toBe('run')
    expect(gateDirectRoute('full')).toBe('run')
  })
})

describe('the gated skill', () => {
  function innerSkill(): AgentSkill & { executeTool: ReturnType<typeof vi.fn> } {
    return {
      id: 'inner',
      systemPrompt: 'BASE',
      tools: [],
      executeTool: vi.fn(async () => ({ output: 'done', summary: 'x' })),
    }
  }
  function setup(mode: ChatPermissionMode, answer: ApprovalChoice = 'allow') {
    const inner = innerSkill()
    const always = new Set<string>()
    const approve = vi.fn(async () => answer)
    const skill = gateSkillWithPermissions(inner, {
      mode: () => mode,
      isAlwaysAllowed: (scope) => always.has(scope),
      allowAlways: (scope) => void always.add(scope),
      userTypedUrl: (url) => url === 'https://typed.example/',
      approve,
    })
    return { inner, skill, approve, always }
  }
  const call = (name: string, input: Record<string, unknown> = {}) => ({ id: '1', name, input })

  it('adds the plan hint to the system prompt only in plan mode', () => {
    expect(setup('plan').skill.systemPrompt).toContain(PLAN_MODE_SYSTEM_HINT)
    expect(setup('auto-edit').skill.systemPrompt).toBe('BASE')
  })

  it('plan: returns a read-only error result without running the tool', async () => {
    const { skill, inner } = setup('plan')
    const result = await skill.executeTool(call('open_documents'))
    expect(result).toMatchObject({ output: PLAN_MODE_BLOCKED, isError: true })
    expect(inner.executeTool).not.toHaveBeenCalled()
  })

  it('ask: a denial is an error result, an allow runs the tool', async () => {
    const denied = setup('ask', 'deny')
    expect(await denied.skill.executeTool(call('ask_document_ai'))).toMatchObject({
      output: PERMISSION_DENIED,
      isError: true,
    })
    expect(denied.inner.executeTool).not.toHaveBeenCalled()
    const allowed = setup('ask', 'allow')
    expect(await allowed.skill.executeTool(call('ask_document_ai'))).toMatchObject({
      output: 'done',
    })
  })

  it('ask: "Always allow in this chat" stops asking for that tool', async () => {
    const { skill, approve } = setup('ask', 'always')
    await skill.executeTool(call('open_documents'))
    await skill.executeTool(call('open_documents'))
    expect(approve).toHaveBeenCalledTimes(1)
  })

  it('auto-edit: a typed URL reads at once, another asks first', async () => {
    const { skill, approve, inner } = setup('auto-edit')
    await skill.executeTool(call('read_url', { url: 'https://typed.example/' }))
    expect(approve).not.toHaveBeenCalled()
    await skill.executeTool(call('read_url', { url: 'https://other.example/?q=secret' }))
    expect(approve).toHaveBeenCalledTimes(1)
    expect(inner.executeTool).toHaveBeenCalledTimes(2)
  })

  it('auto-edit: "Always allow" for read_url covers that site only', async () => {
    const { skill, approve } = setup('auto-edit', 'always')
    await skill.executeTool(call('read_url', { url: 'https://a.example/x?q=1' }))
    await skill.executeTool(call('read_url', { url: 'https://a.example/y' }))
    expect(approve).toHaveBeenCalledTimes(1)
    await skill.executeTool(call('read_url', { url: 'https://b.example/' }))
    expect(approve).toHaveBeenCalledTimes(2)
    expect(approvalScope('read_url', { url: ' https://A.example/p ' })).toBe('read_url@a.example')
    expect(approvalScope('open_documents', {})).toBe('open_documents')
  })

  it('full: runs edits and outside calls without asking', async () => {
    const { skill, approve, inner } = setup('full')
    await skill.executeTool(call('open_documents'))
    await skill.executeTool(call('read_url', { url: 'https://other.example/' }))
    expect(approve).not.toHaveBeenCalled()
    expect(inner.executeTool).toHaveBeenCalledTimes(2)
  })
})

describe('approval queue', () => {
  it('settles with the answer and clears the card', async () => {
    const onChange = vi.fn()
    const queue = createApprovalQueue(onChange)
    const pending = queue.request({
      scope: 'open_documents',
      tool: 'open_documents',
      category: 'edit',
    })
    expect(queue.pending()?.scope).toBe('open_documents')
    queue.answer('always')
    await expect(pending).resolves.toBe('always')
    expect(queue.pending()).toBeNull()
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('settles as deny on abort (Stop / Escape) and on cancel, so no promise is left waiting', async () => {
    const queue = createApprovalQueue(() => {})
    const controller = new AbortController()
    const aborted = queue.request(
      { scope: 'read_url@a.example', tool: 'read_url', category: 'external' },
      controller.signal,
    )
    controller.abort()
    await expect(aborted).resolves.toBe('deny')
    const cancelled = queue.request({
      scope: 'read_url@a.example',
      tool: 'read_url',
      category: 'external',
    })
    queue.cancel()
    await expect(cancelled).resolves.toBe('deny')
    const already = new AbortController()
    already.abort()
    await expect(
      queue.request({ scope: 'x', tool: 'x', category: 'external' }, already.signal),
    ).resolves.toBe('deny')
  })

  it('a newer request denies the one before it', async () => {
    const queue = createApprovalQueue(() => {})
    const first = queue.request({ scope: 'a', tool: 'a', category: 'edit' })
    const second = queue.request({ scope: 'b', tool: 'b', category: 'edit' })
    await expect(first).resolves.toBe('deny')
    queue.answer('allow')
    await expect(second).resolves.toBe('allow')
  })
})

describe('parseDroppedInternalPaths', () => {
  it('reads the JSON array Home puts on a Folders or Recent drag', () => {
    expect(parseDroppedInternalPaths('["/Users/a/Report.docx","/Users/a/Budget.xlsx"]')).toEqual([
      '/Users/a/Report.docx',
      '/Users/a/Budget.xlsx',
    ])
    expect(parseDroppedInternalPaths('["C:\\\\Docs\\\\a.docx"]')).toEqual(['C:\\Docs\\a.docx'])
  })

  it('drops non-strings, blanks, relative paths and duplicates', () => {
    expect(parseDroppedInternalPaths('["/a.md", 3, null, "", "  ", "rel/b.md", "/a.md"]')).toEqual([
      '/a.md',
    ])
  })

  it('returns nothing for an empty, malformed or non-array payload', () => {
    expect(parseDroppedInternalPaths('')).toEqual([])
    expect(parseDroppedInternalPaths('not json')).toEqual([])
    expect(parseDroppedInternalPaths('{"path":"/a.md"}')).toEqual([])
    expect(parseDroppedInternalPaths('"/a.md"')).toEqual([])
  })
})

describe('Direct Route after the open-documents lookup', () => {
  it('drops the target when Plan mode was chosen during the lookup', () => {
    expect(directTargetAfterLookup({ id: 'tab-1' }, 'plan')).toBeNull()
  })

  it('keeps it in every other mode, and keeps no target as none', () => {
    for (const mode of ['ask', 'auto-edit', 'full'] as const)
      expect(directTargetAfterLookup({ id: 'tab-1' }, mode)).toEqual({ id: 'tab-1' })
    expect(directTargetAfterLookup(null, 'full')).toBeNull()
  })
})

describe('ask_document_ai pinned to the approved document', () => {
  const doc = (id: string, title: string, position: string): WorkDocument =>
    ({ id, kind: 'docs', title, position, worker: true }) as WorkDocument
  const report = doc('tab-1', 'Report', 'front')
  const budget = doc('tab-2', 'Budget', 'front')

  it('binds each task to the id its reference names now', () => {
    const pinned = pinWorkTargets({ tasks: [{ document: 'front', instruction: 'Fix typos' }] }, [
      report,
    ])
    expect(pinned).toEqual({
      ok: true,
      input: { tasks: [{ document: 'tab-1', instruction: 'Fix typos' }] },
      ids: ['tab-1'],
    })
  })

  it('fails before asking when a reference names no single document', () => {
    const pinned = pinWorkTargets({ tasks: [{ document: 'left', instruction: 'x' }] }, [report])
    expect(pinned.ok).toBe(false)
  })

  it('knows when a pinned document was closed', () => {
    expect(pinnedTargetsOpen(['tab-1'], [report, budget])).toBe(true)
    expect(pinnedTargetsOpen(['tab-1'], [budget])).toBe(false)
  })

  function workSkill(): AgentSkill & { executeTool: ReturnType<typeof vi.fn> } {
    return {
      id: 'work',
      systemPrompt: '',
      tools: [{ name: 'ask_document_ai', description: '', inputSchema: { type: 'object' } }],
      executeTool: vi.fn(async () => ({ output: 'done', summary: 'x' })),
    }
  }

  it('edits the document the card was shown for after a tab switch during approval', async () => {
    let open: WorkDocument[] = [report]
    const pinning = pinDocumentWork({ list: async () => open, planMode: () => false })
    const inner = workSkill()
    const skill = pinning.outer(
      gateSkillWithPermissions(pinning.check(inner), {
        mode: () => 'ask',
        isAlwaysAllowed: () => false,
        allowAlways: () => undefined,
        userTypedUrl: () => false,
        approve: async () => {
          // the reader brings another document to the front while the card waits
          open = [{ ...report, position: 'left' } as WorkDocument, budget]
          return 'allow' as ApprovalChoice
        },
      }),
    )
    await skill.executeTool({
      id: 'c1',
      name: 'ask_document_ai',
      input: { document: 'front', instruction: 'Fix typos' },
    })
    expect(inner.executeTool).toHaveBeenCalledTimes(1)
    expect(inner.executeTool.mock.calls[0]![0].input).toEqual({
      tasks: [{ document: 'tab-1', instruction: 'Fix typos' }],
    })
  })

  it('cancels when the approved document was closed during approval', async () => {
    let open: WorkDocument[] = [report]
    const pinning = pinDocumentWork({ list: async () => open, planMode: () => false })
    const inner = workSkill()
    const skill = pinning.outer(
      gateSkillWithPermissions(pinning.check(inner), {
        mode: () => 'ask',
        isAlwaysAllowed: () => false,
        allowAlways: () => undefined,
        userTypedUrl: () => false,
        approve: async () => {
          open = [budget]
          return 'allow' as ApprovalChoice
        },
      }),
    )
    const result = await skill.executeTool({
      id: 'c2',
      name: 'ask_document_ai',
      input: { document: 'front', instruction: 'Fix typos' },
    })
    expect(inner.executeTool).not.toHaveBeenCalled()
    expect(result).toMatchObject({ output: PINNED_TARGET_GONE, isError: true })
  })

  it('leaves Plan mode to the gate, which blocks the edit', async () => {
    const list = vi.fn(async () => [report])
    const pinning = pinDocumentWork({ list, planMode: () => true })
    const inner = workSkill()
    const skill = pinning.outer(
      gateSkillWithPermissions(pinning.check(inner), {
        mode: () => 'plan',
        isAlwaysAllowed: () => false,
        allowAlways: () => undefined,
        userTypedUrl: () => false,
        approve: async () => 'allow' as ApprovalChoice,
      }),
    )
    const result = await skill.executeTool({
      id: 'c3',
      name: 'ask_document_ai',
      input: { document: 'front', instruction: 'x' },
    })
    expect(list).not.toHaveBeenCalled()
    expect(inner.executeTool).not.toHaveBeenCalled()
    expect(result).toMatchObject({ output: PLAN_MODE_BLOCKED, isError: true })
  })
})

describe('Plan mode chosen while an ask_document_ai approval waits', () => {
  it('refuses the edit after the card is approved', async () => {
    const doc = {
      id: 'tab-1',
      kind: 'docs',
      title: 'Report',
      position: 'front',
      worker: true,
    } as WorkDocument
    let mode: ChatPermissionMode = 'ask'
    const pinning = pinDocumentWork({ list: async () => [doc], planMode: () => mode === 'plan' })
    const inner: AgentSkill & { executeTool: ReturnType<typeof vi.fn> } = {
      id: 'work',
      systemPrompt: '',
      tools: [{ name: 'ask_document_ai', description: '', inputSchema: { type: 'object' } }],
      executeTool: vi.fn(async () => ({ output: 'done', summary: 'x' })),
    }
    const skill = pinning.outer(
      gateSkillWithPermissions(pinning.check(inner), {
        mode: () => mode,
        isAlwaysAllowed: () => false,
        allowAlways: () => undefined,
        userTypedUrl: () => false,
        approve: async () => {
          // the reader switches to Plan mode, then answers the card
          mode = 'plan'
          return 'allow' as ApprovalChoice
        },
      }),
    )
    const result = await skill.executeTool({
      id: 'c4',
      name: 'ask_document_ai',
      input: { document: 'front', instruction: 'Fix typos' },
    })
    expect(inner.executeTool).not.toHaveBeenCalled()
    expect(result).toMatchObject({ output: PLAN_MODE_BLOCKED, isError: true })
  })
})

describe('an internal drop granted after a conversation switch', () => {
  it('attaches only to the conversation and visit it was dropped on', () => {
    const origin = { chatId: 'kb-ask-1', generation: 3 }
    expect(dropStillApplies(origin, { chatId: 'kb-ask-1', generation: 3 })).toBe(true)
    expect(dropStillApplies(origin, { chatId: 'kb-ask-2', generation: 4 })).toBe(false)
    // left and came back: still a different visit
    expect(dropStillApplies(origin, { chatId: 'kb-ask-1', generation: 5 })).toBe(false)
  })
})
