import { describe, expect, it } from 'vitest'
import {
  createOpenDocumentsSkill,
  OPEN_DOCUMENTS_TOOL,
  parseOpenDocumentsInput,
  type OpenDocumentsRequest,
  type OpenDocumentsResult,
} from '../src/open-documents-skill'

function makeSkill(open?: (r: OpenDocumentsRequest) => Promise<OpenDocumentsResult>) {
  const requests: OpenDocumentsRequest[] = []
  const skill = createOpenDocumentsSkill({
    open: async (r) => {
      requests.push(r)
      return open
        ? open(r)
        : { opened: r.documents.length, split: r.split && r.documents.length === 2 }
    },
  })
  return { skill, requests }
}

const call = (input: Record<string, unknown>) => ({ id: 't1', name: OPEN_DOCUMENTS_TOOL, input })

const plan = { kind: 'docx', title: 'Trip plan', brief: 'A school trip plan for 3 days' }
const budget = { kind: 'xlsx', title: 'Trip budget', brief: 'A budget for the trip, 30 pupils' }

describe('parseOpenDocumentsInput', () => {
  it('accepts one or two documents and splits two by default', () => {
    const one = parseOpenDocumentsInput({ documents: [plan] })
    expect(one).toEqual({ ok: true, request: { documents: [plan], split: false, beside: false } })
    const two = parseOpenDocumentsInput({ documents: [plan, budget] })
    expect(two.ok && two.request.split).toBe(true)
    const noSplit = parseOpenDocumentsInput({ documents: [plan, budget], split: false })
    expect(noSplit.ok && noSplit.request.split).toBe(false)
  })

  it('opens one document beside the one on screen only when asked, never two', () => {
    const one = parseOpenDocumentsInput({ documents: [budget], beside: true })
    expect(one.ok && one.request).toEqual({ documents: [budget], split: false, beside: true })
    const asText = parseOpenDocumentsInput({ documents: [budget], beside: 'true' })
    expect(asText.ok && asText.request.beside).toBe(true)
    const off = parseOpenDocumentsInput({ documents: [budget], beside: 'yes' })
    expect(off.ok && off.request.beside).toBe(false)
    const two = parseOpenDocumentsInput({ documents: [plan, budget], beside: true })
    expect(two.ok && two.request).toMatchObject({ split: true, beside: false })
  })

  it('takes a JSON-string list and a "type" or ".ext" kind', () => {
    const parsed = parseOpenDocumentsInput({
      documents: JSON.stringify([{ type: '.XLSX', title: '  Budget  ', brief: 'b' }]),
    })
    expect(parsed).toEqual({
      ok: true,
      request: {
        documents: [{ kind: 'xlsx', title: 'Budget', brief: 'b' }],
        split: false,
        beside: false,
      },
    })
  })

  it('rejects empty, oversized, unknown-kind and brief-less requests', () => {
    expect(parseOpenDocumentsInput({}).ok).toBe(false)
    expect(parseOpenDocumentsInput({ documents: [] }).ok).toBe(false)
    expect(parseOpenDocumentsInput({ documents: [plan, budget, plan, budget] }).ok).toBe(false)
    expect(parseOpenDocumentsInput({ documents: [{ ...plan, kind: 'pdf' }] }).ok).toBe(false)
    expect(parseOpenDocumentsInput({ documents: [{ ...plan, brief: ' ' }] }).ok).toBe(false)
    expect(parseOpenDocumentsInput({ documents: 'not json' }).ok).toBe(false)
  })

  it('names an untitled document after its kind', () => {
    const parsed = parseOpenDocumentsInput({ documents: [{ kind: 'pptx', brief: 'x' }] })
    expect(parsed.ok && parsed.request.documents[0]!.title).toBe('Untitled presentation')
  })
})

describe('createOpenDocumentsSkill', () => {
  it('opens through deps and reports what opened', async () => {
    const { skill, requests } = makeSkill()
    const result = await skill.executeTool(call({ documents: [plan, budget], split: true }))
    expect(result.isError).toBeUndefined()
    expect(requests).toHaveLength(1)
    expect(requests[0]!.split).toBe(true)
    expect(result.output).toContain('side by side')
    expect(result.summary).toBe('Trip plan (docx), Trip budget (xlsx)')
  })

  it('says where a document opened beside the one on screen went', async () => {
    const placed = makeSkill(async () => ({ opened: 1, split: true }))
    const ok = await placed.skill.executeTool(call({ documents: [budget], beside: true }))
    expect(placed.requests[0]!.beside).toBe(true)
    expect(ok.output).toContain('side by side with the document on screen')
    const alone = makeSkill(async () => ({ opened: 1, split: false }))
    const out = await alone.skill.executeTool(call({ documents: [budget], beside: true }))
    expect(out.isError).toBeUndefined()
    expect(out.output).not.toContain('side by side')
    expect(out.output).toContain('could not be placed beside the document on screen')
  })

  it('describes the beside option to the model', () => {
    const { skill } = makeSkill()
    const tool = skill.tools[0]!
    expect(tool.description).toContain('beside true')
    const props = (tool.inputSchema as { properties: Record<string, { type: string }> }).properties
    expect(props.beside?.type).toBe('boolean')
    expect(skill.systemPrompt).toContain('beside true')
  })

  it('guides the format choice across all five kinds', () => {
    const { systemPrompt } = makeSkill().skill
    expect(systemPrompt).toMatch(/xlsx: numbers, budgets, schedules, trackers/)
    expect(systemPrompt).toContain('structured tables')
    expect(systemPrompt).toMatch(/docx: formal reports, letters, proposals, plans and policies/)
    expect(systemPrompt).toMatch(/pptx: presentations, pitch decks and briefings/)
    expect(systemPrompt).toMatch(/html: interactive web pages, visual dashboards, landing pages/)
    expect(systemPrompt).toContain('shareable mockups')
    expect(systemPrompt).toMatch(/md: clean technical notes, specs, outlines and documentation/)
  })

  it('tells the model to carry gathered facts into each brief', () => {
    const { systemPrompt } = makeSkill().skill
    expect(systemPrompt).toContain('concrete facts, figures and agreed structure')
    expect(systemPrompt).toContain('nothing is lost in the')
  })

  it('reports a bad request without calling the host', async () => {
    const { skill, requests } = makeSkill()
    const result = await skill.executeTool(call({ documents: [{ kind: 'pdf', brief: 'x' }] }))
    expect(result.isError).toBe(true)
    expect(requests).toEqual([])
  })

  it('reports the missing file without claiming it opened', async () => {
    const slides = { kind: 'pptx', title: 'Trip slides', brief: 'Brief parents' }
    const { skill, requests } = makeSkill(async () => ({
      opened: 2,
      failedIndices: [1],
      split: false,
    }))
    const out = await skill.executeTool(
      call({ documents: [plan, budget, slides], split: true, beside: true }),
    )
    expect(requests[0]).toMatchObject({ split: true, beside: false })
    expect(out.summary).toBe('Trip plan (docx), Trip slides (pptx)')
    expect(out.output).toContain('failed to open: Trip budget (xlsx)')
  })

  it('treats nothing opened, partial opens and host errors honestly', async () => {
    const none = makeSkill(async () => ({ opened: 0, split: false }))
    expect((await none.skill.executeTool(call({ documents: [plan] }))).isError).toBe(true)
    const partial = makeSkill(async () => ({ opened: 1, split: false }))
    const out = await partial.skill.executeTool(call({ documents: [plan, budget] }))
    expect(out.isError).toBeUndefined()
    expect(out.output).toContain('only 1 of 2 opened')
    expect(out.output).toContain('could not be placed side by side')
    const failing = makeSkill(async () => {
      throw new Error('no window')
    })
    const failed = await failing.skill.executeTool(call({ documents: [plan] }))
    expect(failed.isError).toBe(true)
    expect(failed.output).toContain('no window')
  })

  it('corrects a reply that claims an open that did not happen', () => {
    const { skill } = makeSkill()
    expect(skill.verifyResponse!("I've opened your budget sheet.", [])).toMatch(/did not succeed/)
    expect(
      skill.verifyResponse!("I've opened your budget sheet.", [
        { name: OPEN_DOCUMENTS_TOOL, ok: true },
      ]),
    ).toBeNull()
    expect(skill.verifyResponse!('What do you need for the trip?', [])).toBeNull()
  })
})
it('waits for confirmed writes and passes the cancellation signal to the host', async () => {
  const controller = new AbortController()
  const skill = createOpenDocumentsSkill({
    open: async (_request, signal) => {
      expect(signal).toBe(controller.signal)
      return { opened: 2, split: false, writing: ['changed', 'unchanged'] }
    },
  })
  const result = await skill.executeTool(call({ documents: [plan, budget] }), controller.signal)
  expect(result.output).toContain('Trip plan (docx): opened and edited')
  expect(result.output).toContain('Trip budget (xlsx): opened; no changes confirmed')
  expect(result.output).not.toContain('completion is unconfirmed')
})
