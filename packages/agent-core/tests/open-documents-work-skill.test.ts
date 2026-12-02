import { describe, expect, it } from 'vitest'
import {
  ASK_DOCUMENT_AI_TOOL,
  createOpenDocumentsWorkSkill,
  formatWorkTaskResult,
  LIST_OPEN_DOCUMENTS_TOOL,
  parseAskDocumentAiInput,
  READ_OPEN_DOCUMENT_TOOL,
  resolveWorkTarget,
  type WorkDocument,
  type WorkReadRequest,
  type WorkTask,
  type WorkTaskResult,
} from '../src/open-documents-work-skill'

const schedule: WorkDocument = {
  id: 't3',
  kind: 'docs',
  title: 'Trip schedule',
  position: 'left',
  worker: true,
}
const budget: WorkDocument = {
  id: 't4',
  kind: 'sheets',
  title: 'Untitled Spreadsheet',
  position: 'right',
  worker: true,
  dirty: true,
}
const otherSheet: WorkDocument = {
  id: 't5',
  kind: 'sheets',
  title: 'Untitled Spreadsheet',
  position: 'background',
  worker: true,
}
const notes: WorkDocument = {
  id: 't6',
  kind: 'markdown',
  title: 'Notes',
  position: 'background',
  worker: false,
}
const pdf: WorkDocument = {
  id: 't7',
  kind: 'pdf',
  title: 'Brochure',
  position: 'background',
  worker: false,
}

function makeSkill(
  docs: WorkDocument[],
  ask?: (tasks: WorkTask[], signal?: AbortSignal) => Promise<WorkTaskResult[]>,
) {
  const reads: WorkReadRequest[] = []
  const asks: WorkTask[][] = []
  const skill = createOpenDocumentsWorkSkill({
    list: async () => docs,
    read: async (request) => {
      reads.push(request)
      return { text: `content of ${request.id}`, truncated: request.id === 't4' }
    },
    ask: async (tasks, signal) => {
      asks.push(tasks)
      return ask
        ? ask(tasks, signal)
        : tasks.map((t) => ({ id: t.id, ok: true, summary: `did ${t.id}`, changes: 2 }))
    },
  })
  return { skill, reads, asks }
}

const call = (name: string, input: Record<string, unknown>) => ({ id: 'c1', name, input })

describe('resolveWorkTarget', () => {
  const docs = [schedule, budget, otherSheet]

  it('resolves positions, ids and unique titles', () => {
    expect(resolveWorkTarget(docs, 'left')).toEqual({ ok: true, doc: schedule })
    expect(resolveWorkTarget(docs, ' RIGHT ')).toEqual({ ok: true, doc: budget })
    expect(resolveWorkTarget(docs, 't5')).toEqual({ ok: true, doc: otherSheet })
    expect(resolveWorkTarget(docs, 'trip schedule')).toEqual({ ok: true, doc: schedule })
  })

  it('refuses a title two documents share and names the alternatives', () => {
    const result = resolveWorkTarget(docs, 'Untitled Spreadsheet')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('2 documents are called')
      expect(result.error).toContain('id t4')
      expect(result.error).toContain('id t5')
    }
  })

  it('takes the only open document for an empty target or "front"', () => {
    expect(resolveWorkTarget([budget], '')).toEqual({ ok: true, doc: budget })
    expect(resolveWorkTarget([budget], 'front')).toEqual({ ok: true, doc: budget })
    expect(resolveWorkTarget(docs, '').ok).toBe(false)
    expect(resolveWorkTarget(docs, 'front').ok).toBe(false)
  })

  it('reports an unknown target and an empty window', () => {
    expect(resolveWorkTarget(docs, 'nope').ok).toBe(false)
    const none = resolveWorkTarget([], 'left')
    expect(none.ok === false && none.error).toContain('no documents are open')
  })
})

describe('parseAskDocumentAiInput', () => {
  it('accepts a task list, a JSON string and a single top-level task', () => {
    expect(
      parseAskDocumentAiInput({ tasks: [{ document: 'left', instruction: ' add x ' }] }),
    ).toEqual({ ok: true, tasks: [{ document: 'left', instruction: 'add x' }] })
    const json = parseAskDocumentAiInput({
      tasks: JSON.stringify([{ document: 'right', instruction: 'y' }]),
    })
    expect(json.ok && json.tasks[0]!.document).toBe('right')
    const single = parseAskDocumentAiInput({ document: 't3', instruction: 'z' })
    expect(single).toEqual({ ok: true, tasks: [{ document: 't3', instruction: 'z' }] })
  })

  it('rejects empty, oversized and too many tasks', () => {
    expect(parseAskDocumentAiInput({}).ok).toBe(false)
    expect(parseAskDocumentAiInput({ tasks: [{ document: 'left', instruction: ' ' }] }).ok).toBe(
      false,
    )
    expect(
      parseAskDocumentAiInput({ tasks: [{ document: 'left', instruction: 'x'.repeat(8_001) }] }).ok,
    ).toBe(false)
    const four = Array.from({ length: 4 }, () => ({ document: 'left', instruction: 'x' }))
    expect(parseAskDocumentAiInput({ tasks: four }).ok).toBe(false)
  })
})

describe('formatWorkTaskResult', () => {
  it('reports done, no-op, failure and a partial stop', () => {
    expect(
      formatWorkTaskResult(budget, { id: 't4', ok: true, changes: 1, summary: 'Added row' }),
    ).toBe(
      'right "Untitled Spreadsheet" (spreadsheet): done, 1 change applied\n  its AI said: Added row',
    )
    expect(formatWorkTaskResult(budget, { id: 't4', ok: true, changes: 0 })).toContain(
      'finished without changing',
    )
    expect(formatWorkTaskResult(schedule, { id: 't3', ok: false, error: 'busy' })).toBe(
      'left "Trip schedule" (document): failed: busy',
    )
    expect(formatWorkTaskResult(schedule, { id: 't3', ok: false, timedOut: true })).toContain(
      'timed out (some changes may already be applied',
    )
  })
})

describe('createOpenDocumentsWorkSkill', () => {
  it('declares the three tools with their required arguments', () => {
    const { skill } = makeSkill([])
    expect(skill.tools.map((t) => t.name)).toEqual([
      LIST_OPEN_DOCUMENTS_TOOL,
      READ_OPEN_DOCUMENT_TOOL,
      ASK_DOCUMENT_AI_TOOL,
    ])
    const ask = skill.tools.find((t) => t.name === ASK_DOCUMENT_AI_TOOL)!
    expect(ask.inputSchema.required).toEqual(['tasks'])
    const items = (ask.inputSchema.properties as Record<string, { items: { required: string[] } }>)
      .tasks.items
    expect(items.required).toEqual(['document', 'instruction'])
    expect(skill.systemPrompt).toContain('ask_document_ai')
  })

  it('lists documents with position, id and whether they can be edited', async () => {
    const { skill } = makeSkill([schedule, budget, notes])
    const result = await skill.executeTool(call(LIST_OPEN_DOCUMENTS_TOOL, {}))
    expect(result.isError).toBeFalsy()
    expect(result.output).toContain('- left "Trip schedule" (document, id t3): its AI can edit it')
    expect(result.output).toContain('right "Untitled Spreadsheet" (spreadsheet, id t4)')
    expect(result.output).toContain('unsaved changes')
    expect(result.output).toContain('Notes" (Markdown note, id t6): read only from this chat')
  })

  it('reads by position with a range, and refuses a PDF', async () => {
    const { skill, reads } = makeSkill([schedule, budget, pdf])
    const result = await skill.executeTool(
      call(READ_OPEN_DOCUMENT_TOOL, { document: 'right', range: 'A1:F40', start_block: 'x' }),
    )
    expect(reads).toEqual([{ id: 't4', range: 'A1:F40' }])
    expect(result.output).toContain('content of t4')
    expect(result.output).toContain('cut to fit')
    const blocks = await skill.executeTool(
      call(READ_OPEN_DOCUMENT_TOOL, { document: 'left', start_block: 2, end_block: '5' }),
    )
    expect(blocks.isError).toBeFalsy()
    expect(reads[1]).toEqual({ id: 't3', startBlock: 2, endBlock: 5 })
    const refused = await skill.executeTool(call(READ_OPEN_DOCUMENT_TOOL, { document: 't7' }))
    expect(refused.isError).toBe(true)
    expect(reads).toHaveLength(2)
  })

  it('hands PDF and Markdown work to their editor AIs; a PDF is read through its AI', async () => {
    const workerPdf: WorkDocument = { ...pdf, position: 'left', worker: true }
    const workerNotes: WorkDocument = { ...notes, position: 'right', worker: true }
    const { skill, reads, asks } = makeSkill([workerPdf, workerNotes])
    const listed = await skill.executeTool(call(LIST_OPEN_DOCUMENTS_TOOL, {}))
    expect(listed.output).toContain(
      'Brochure" (PDF, id t7): its AI can read, summarize, annotate and fill it',
    )
    expect(listed.output).toContain('Notes" (Markdown note, id t6): its AI can edit it')
    const refused = await skill.executeTool(call(READ_OPEN_DOCUMENT_TOOL, { document: 'left' }))
    expect(refused.isError).toBe(true)
    expect(refused.output).toContain('ask_document_ai')
    expect(reads).toHaveLength(0)
    const result = await skill.executeTool(
      call(ASK_DOCUMENT_AI_TOOL, {
        tasks: [
          { document: 'left', instruction: 'Summarize the prices' },
          { document: 'right', instruction: 'Add the prices as a list' },
        ],
      }),
    )
    expect(result.isError).toBeFalsy()
    expect(asks).toEqual([
      [
        { id: 't7', instruction: 'Summarize the prices' },
        { id: 't6', instruction: 'Add the prices as a list' },
      ],
    ])
    expect(skill.systemPrompt).toContain('A PDF cannot be read with read_open_document')
  })

  it('tells the model to report a failed task plainly, without the routing', () => {
    const { skill } = makeSkill([schedule])
    expect(skill.systemPrompt).toContain('When a task failed, tell the user in plain words')
    expect(skill.systemPrompt).toContain('close and reopen')
    expect(skill.systemPrompt).toContain('never mention an editor AI, an AI panel')
  })

  it('runs tasks for both halves in one host call and reports each', async () => {
    const { skill, asks } = makeSkill([schedule, budget])
    const result = await skill.executeTool(
      call(ASK_DOCUMENT_AI_TOOL, {
        tasks: [
          { document: 'left', instruction: 'Add an emergency contacts block' },
          { document: 'right', instruction: 'Add an insurance row' },
        ],
      }),
    )
    expect(asks).toEqual([
      [
        { id: 't3', instruction: 'Add an emergency contacts block' },
        { id: 't4', instruction: 'Add an insurance row' },
      ],
    ])
    expect(result.isError).toBe(false)
    expect(result.output.split('\n')[0]).toBe(
      'left "Trip schedule" (document): done, 2 changes applied',
    )
    expect(result.output).toContain('right "Untitled Spreadsheet" (spreadsheet): done')
  })

  it('refuses documents without an editor AI, duplicates and unknown targets without asking', async () => {
    const { skill, asks } = makeSkill([schedule, notes])
    const result = await skill.executeTool(
      call(ASK_DOCUMENT_AI_TOOL, {
        tasks: [
          { document: 't6', instruction: 'x' },
          { document: 'right', instruction: 'y' },
        ],
      }),
    )
    expect(asks).toEqual([])
    expect(result.isError).toBe(true)
    expect(result.output).toContain('cannot be changed from this chat')
    expect(result.output).toContain('no document is on the right')

    const dup = await skill.executeTool(
      call(ASK_DOCUMENT_AI_TOOL, {
        tasks: [
          { document: 'left', instruction: 'a' },
          { document: 't3', instruction: 'b' },
        ],
      }),
    )
    expect(asks).toEqual([[{ id: 't3', instruction: 'a' }]])
    expect(dup.isError).toBe(false)
    expect(dup.output).toContain('already has a task in this call')
  })

  it('passes the abort signal and turns a host failure into per-task errors', async () => {
    let seen: AbortSignal | undefined
    const { skill } = makeSkill([schedule], async (_tasks, signal) => {
      seen = signal
      throw new Error('window closed')
    })
    const controller = new AbortController()
    const result = await skill.executeTool(
      call(ASK_DOCUMENT_AI_TOOL, { tasks: [{ document: 'left', instruction: 'x' }] }),
      controller.signal,
    )
    expect(seen).toBe(controller.signal)
    expect(result.isError).toBe(true)
    expect(result.output).toBe('left "Trip schedule" (document): failed: window closed')
  })

  it('flags a claimed change that no ask_document_ai backs', () => {
    const { skill } = makeSkill([])
    // a turn that never touched the open documents is not this skill's business
    expect(skill.verifyResponse!('I have updated the budget.', [])).toBeNull()
    expect(
      skill.verifyResponse!('I have updated the budget.', [
        { name: LIST_OPEN_DOCUMENTS_TOOL, ok: true },
      ]),
    ).toContain('did not succeed')
    expect(
      skill.verifyResponse!('I have updated the budget.', [
        { name: ASK_DOCUMENT_AI_TOOL, ok: false },
      ]),
    ).toContain('did not succeed')
    expect(
      skill.verifyResponse!('I have added a summary.', [
        { name: READ_OPEN_DOCUMENT_TOOL, ok: true },
        { name: 'create_document', ok: true },
      ]),
    ).toBeNull()
    expect(
      skill.verifyResponse!('I have updated the budget.', [
        { name: ASK_DOCUMENT_AI_TOOL, ok: true },
      ]),
    ).toBeNull()
    expect(skill.verifyResponse!('Here is the plan.', [])).toBeNull()
  })
})
