import { afterEach, describe, expect, it, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import { HAND_BACK_TOOL, createHandBackSkill } from '@genoffice/agent-core'
import {
  createHostedRunGate,
  type HostedRunGate,
  type HostedRunOutcome,
  type HostedRunRequest,
  type HostedRunSource,
} from '@genoffice/ui'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { executeTool, type ToolExecution } from '../src/renderer/ai/tools'
import { createSkillsSkill } from '../src/renderer/ai/skills-skill'
import { hostedToolEffect } from '../src/renderer/ai/hosted-tool-effect'
import {
  PANEL_RUN_CONTEXT,
  directRunContext,
  runContextSwitchResets,
} from '../src/renderer/ai/run-context'

const editors = new Set<Editor>()
afterEach(() => {
  for (const editor of editors) editor.destroy()
  editors.clear()
})

function createEditor(): Editor {
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: editorExtensions,
    content: {
      type: 'doc',
      content: [
        {
          type: 'docParagraph',
          attrs: { docxIndex: null },
          content: [{ type: 'text', text: 'Body paragraph.' }],
        },
      ],
    },
  })
  editors.add(editor)
  return editor
}

const NUM_IDS = { bullet: null, ordered: null }
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** a shell that offers one direct request, and a runner that records how it was started */
async function startDirect(thread = 'kb-ask-1') {
  const queue: HostedRunRequest[] = [
    { requestId: 'r1', instruction: 'tidy the intro', direct: true, thread },
  ]
  const reports: HostedRunOutcome[] = []
  const hooks: { available?: () => void } = {}
  const source: HostedRunSource = {
    takeHostedRun: async () => queue.shift() ?? null,
    onHostedRunAvailable: (handler) => {
      hooks.available = handler
      return () => delete hooks.available
    },
    reportHostedRun: (outcome) => reports.push(outcome),
  }
  const started: Array<{ instruction: string; request?: { direct: boolean; thread?: string } }> = []
  const runner = { idle: true, cancels: 0 }
  const gate = createHostedRunGate(source, { settleMs: 0, pollMs: 1 })
  gate.setRunner({
    canStart: () => runner.idle,
    start: (instruction, request) => {
      started.push({ instruction, ...(request ? { request } : {}) })
      runner.idle = false
      return true
    },
    cancel: () => {
      runner.cancels++
    },
  })
  hooks.available?.()
  await flush()
  expect(gate.direct).toBe(true)
  return { gate, reports, started, runner }
}

/** what AiPanel's onToolStart / onToolExecuted pass to the gate for one docs tool call */
async function runCounted(
  gate: HostedRunGate,
  editor: Editor,
  name: string,
  input: Record<string, unknown>,
  run: () => ToolExecution | Promise<ToolExecution> = () =>
    executeTool(editor, { id: name, name, input }, NUM_IDS),
): Promise<ToolExecution> {
  const before = editor.state.doc
  let execution: ToolExecution
  try {
    execution = await run()
  } catch (e) {
    // the loop turns a throw into an error result with no mutation
    execution = { output: String(e), isError: true, mutated: false, summary: name }
  }
  gate.noteTool(hostedToolEffect(execution, () => !editor.state.doc.eq(before)))
  return execution
}

describe('docs run context', () => {
  const a = directRunContext('kb-ask-1')
  const b = directRunContext('kb-ask-2')

  it('keeps one conversation going', () => {
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, PANEL_RUN_CONTEXT)).toBe(false)
    expect(runContextSwitchResets(a, a)).toBe(false)
  })

  it('starts fresh between two shell conversations, and between direct and panel turns', () => {
    expect(runContextSwitchResets(a, b)).toBe(true)
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, a)).toBe(true)
    expect(runContextSwitchResets(a, PANEL_RUN_CONTEXT)).toBe(true)
    expect(runContextSwitchResets(directRunContext(undefined), a)).toBe(true)
  })

  it('the runner hears the conversation a direct request was typed in', async () => {
    const { started } = await startDirect('kb-ask-7')
    expect(started).toEqual([
      { instruction: 'tidy the intro', request: { direct: true, thread: 'kb-ask-7' } },
    ])
  })
})

describe('docs direct run: hand_back_to_chat', () => {
  const skillFor = (gate: HostedRunGate) =>
    createHandBackSkill({
      active: () => gate.direct,
      handBack: (reason) => gate.handBack(reason),
    })

  it('offers the tool only while a direct run is in flight', async () => {
    const idle = createHostedRunGate(undefined)
    expect(skillFor(idle).tools.map((tool) => tool.name)).toEqual([])
    const { gate } = await startDirect()
    expect(skillFor(gate).tools.map((tool) => tool.name)).toEqual([HAND_BACK_TOOL])
  })

  it('hands back after reads only, and stops the run', async () => {
    const { gate, reports, runner } = await startDirect()
    const editor = createEditor()
    const read = await runCounted(gate, editor, 'get_document_context', {})
    expect(read.isError).toBeFalsy()
    const out = await skillFor(gate).executeTool(
      { id: 'h', name: HAND_BACK_TOOL, input: { reason: 'needs the budget sheet' } },
      undefined,
    )
    expect(out.isError).toBeFalsy()
    expect(reports).toEqual([
      { requestId: 'r1', ok: false, changes: 0, handBack: true, error: 'needs the budget sheet' },
    ])
    expect(runner.cancels).toBe(1)
  })

  it('keeps the request once the document was edited', async () => {
    const { gate, reports } = await startDirect()
    const editor = createEditor()
    await runCounted(gate, editor, 'get_document_context', {})
    const edit = await runCounted(gate, editor, 'insert_content', {
      html: '<p>New paragraph.</p>',
      afterBlockIndex: 0,
    })
    expect(edit.mutated).toBe(true)
    const out = await skillFor(gate).executeTool(
      { id: 'h', name: HAND_BACK_TOOL, input: { reason: 'x' } },
      undefined,
    )
    expect(out.isError).toBe(true)
    expect(reports).toEqual([])
  })
})

describe('docs direct run: side effects block the hand-back', () => {
  it('a header written beside the document counts', async () => {
    const { gate } = await startDirect()
    const editor = createEditor()
    const hf = {
      read: () => ({
        header: '',
        footer: '',
        headerFirst: null,
        footerFirst: null,
        headerEven: null,
        footerEven: null,
        titlePg: false,
        evenOddHf: false,
        multiSection: false,
      }),
      set: () => null,
    }
    const exec = await runCounted(gate, editor, 'set_header_footer', {}, () =>
      executeTool(
        editor,
        { id: 'hf', name: 'set_header_footer', input: { kind: 'header', text: 'Draft' } },
        NUM_IDS,
        undefined,
        undefined,
        undefined,
        undefined,
        hf,
      ),
    )
    expect(exec.isError).toBeFalsy()
    expect(exec.mutated).toBe(false)
    expect(exec.sideEffect).toBe(true)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('a new file counts, and so does one whose write threw midway', async () => {
    const w = window as unknown as { desktop?: unknown }
    const saved = w.desktop
    try {
      w.desktop = { createDocument: vi.fn(async () => ({ ok: true })) }
      const ok = await startDirect()
      const created = await runCounted(ok.gate, createEditor(), 'create_document', {
        title: 'Summary',
        content: '<p>Body</p>',
      })
      expect(created.sideEffect).toBe(true)
      // a confirmed write: it counts as a change of the run, not only a touch
      expect(created.mutated).toBe(true)
      expect(ok.gate.handBack('x')).toBe('changed')
      ok.gate.finish({ text: 'done' })
      expect(ok.reports.at(-1)?.changes).toBe(1)

      // written, then failed to open: the file is there
      w.desktop = {
        createDocument: vi.fn(async () => ({
          ok: false,
          path: '/tmp/Summary.pdf',
          error: 'open failed',
        })),
      }
      const opened = await startDirect()
      const half = await runCounted(opened.gate, createEditor(), 'create_document', {
        title: 'Summary',
        content: '<p>Body</p>',
        type: 'pdf',
      })
      expect(half.isError).toBe(true)
      expect(half.mutated).toBe(true)
      expect(half.output).toContain('/tmp/Summary.pdf')
      expect(opened.gate.handBack('x')).toBe('changed')

      w.desktop = {
        createDocument: vi.fn(async () => {
          throw new Error('disk full')
        }),
      }
      const threw = await startDirect()
      const failed = await runCounted(threw.gate, createEditor(), 'create_document', {
        title: 'Summary',
        content: '<p>Body</p>',
      })
      expect(failed.isError).toBe(true)
      expect(failed.sideEffect).toBe(true)
      expect(threw.gate.handBack('x')).toBe('changed')

      // a refusal before anything was written leaves the hand-back open
      w.desktop = { createDocument: vi.fn(async () => ({ ok: false, error: 'denied' })) }
      const refused = await startDirect()
      await runCounted(refused.gate, createEditor(), 'create_document', {
        title: 'Summary',
        content: '<p>Body</p>',
      })
      expect(refused.gate.handBack('x')).toBe('accepted')
    } finally {
      w.desktop = saved
    }
  })

  it('a command that ran counts even when it failed', async () => {
    const w = window as unknown as { desktop?: unknown }
    const saved = w.desktop
    try {
      w.desktop = {
        runCli: vi.fn(async () => ({ ok: false, code: 1, stdout: '', stderr: 'boom' })),
      }
      const { gate } = await startDirect()
      const exec = await runCounted(
        gate,
        createEditor(),
        'run_cli',
        {},
        () =>
          createSkillsSkill().executeTool(
            { id: 'c', name: 'run_cli', input: { args: ['convert', 'a.docx'] } },
            undefined,
          ) as Promise<ToolExecution>,
      )
      expect(exec.isError).toBe(true)
      expect(gate.handBack('x')).toBe('changed')
    } finally {
      w.desktop = saved
    }
  })

  it('a call that failed after part of its work landed counts as a change', async () => {
    const { gate } = await startDirect()
    const editor = createEditor()
    const exec = await runCounted(gate, editor, 'apply_ops', {}, () => {
      // a batch that committed its first step, then stopped
      editor.commands.insertContentAt(1, 'Half ')
      throw new Error('op 2 failed')
    })
    expect(exec.isError).toBe(true)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('the reader typing during a successful read leaves the hand-back open', async () => {
    const { gate } = await startDirect()
    const editor = createEditor()
    await runCounted(gate, editor, 'get_document_context', {}, () => {
      editor.commands.insertContentAt(1, 'typed ')
      return executeTool(editor, { id: 'r', name: 'get_document_context', input: {} }, NUM_IDS)
    })
    expect(gate.handBack('x')).toBe('accepted')
  })

  it('a failed call that changed nothing leaves the hand-back open', async () => {
    const { gate } = await startDirect()
    const exec = await runCounted(gate, createEditor(), 'insert_content', {
      html: '',
      afterBlockIndex: 0,
    })
    expect(exec.isError).toBe(true)
    expect(gate.handBack('x')).toBe('accepted')
  })
})

describe('hostedToolEffect', () => {
  it('checks the editor content for a failed call only', () => {
    expect(hostedToolEffect({ isError: true }, () => true)).toEqual({
      mutated: true,
      isError: true,
      sideEffect: false,
    })
    expect(hostedToolEffect({ isError: true }, () => false).mutated).toBe(false)
    // a successful read while the reader types is not the run's change
    const changed = vi.fn(() => true)
    expect(hostedToolEffect({ mutated: false }, changed).mutated).toBe(false)
    expect(changed).not.toHaveBeenCalled()
  })

  it("passes the tool's own side effect through", () => {
    expect(hostedToolEffect({ mutated: false, sideEffect: true }, () => false)).toEqual({
      mutated: false,
      isError: false,
      sideEffect: true,
    })
  })
})
