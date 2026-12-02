import { describe, expect, it } from 'vitest'
import {
  createOpenDocumentsWorkSkill,
  formatWorkRenameResult,
  RENAME_OPEN_DOCUMENT_TOOL,
  type WorkDocument,
  type WorkRenameRequest,
  type WorkRenameResult,
} from '../src/open-documents-work-skill'

const report: WorkDocument = {
  id: 't3',
  kind: 'docs',
  title: 'Untitled Document',
  position: 'left',
  worker: true,
}
const sheet: WorkDocument = {
  id: 't4',
  kind: 'sheets',
  title: 'Budget',
  position: 'right',
  worker: true,
}

function makeSkill(answer?: (r: WorkRenameRequest) => WorkRenameResult, withRename = true) {
  const renames: WorkRenameRequest[] = []
  const skill = createOpenDocumentsWorkSkill({
    list: async () => [report, sheet],
    read: async () => ({ text: '' }),
    ask: async () => [],
    ...(withRename
      ? {
          rename: async (request: WorkRenameRequest) => {
            renames.push(request)
            return answer
              ? answer(request)
              : {
                  id: request.id,
                  ok: true,
                  name: `${request.name}.docx`,
                  path: `/d/${request.name}.docx`,
                }
          },
        }
      : {}),
  })
  return { skill, renames }
}

const call = (input: Record<string, unknown>) => ({
  id: 'c1',
  name: RENAME_OPEN_DOCUMENT_TOOL,
  input,
})

describe('rename_open_document', () => {
  it('is offered only when the host can rename', () => {
    expect(makeSkill().skill.tools.map((t) => t.name)).toContain(RENAME_OPEN_DOCUMENT_TOOL)
    expect(makeSkill(undefined, false).skill.tools.map((t) => t.name)).not.toContain(
      RENAME_OPEN_DOCUMENT_TOOL,
    )
    expect(makeSkill().skill.systemPrompt).toContain('rename_open_document')
    expect(makeSkill(undefined, false).skill.systemPrompt).not.toContain('rename_open_document')
  })

  it('resolves the target by position and passes the trimmed name', async () => {
    const { skill, renames } = makeSkill()
    const result = await skill.executeTool(call({ document: 'left', name: '  Q3 report ' }))
    expect(renames).toEqual([{ id: 't3', name: 'Q3 report' }])
    expect(result.isError).toBe(false)
    expect(result.output).toContain('renamed to "Q3 report.docx"')
  })

  it('refuses an empty or overlong name before asking the host', async () => {
    const { skill, renames } = makeSkill()
    expect((await skill.executeTool(call({ document: 'left', name: ' ' }))).isError).toBe(true)
    expect(
      (await skill.executeTool(call({ document: 'left', name: 'x'.repeat(201) }))).isError,
    ).toBe(true)
    expect(renames).toEqual([])
  })

  it('reports an unknown target and a host refusal as errors', async () => {
    const { skill } = makeSkill(() => ({
      id: 't4',
      ok: false,
      error: 'a file named "B.xlsx" already exists',
    }))
    expect((await skill.executeTool(call({ document: 'nowhere', name: 'x' }))).isError).toBe(true)
    const refused = await skill.executeTool(call({ document: 'right', name: 'B' }))
    expect(refused.isError).toBe(true)
    expect(refused.output).toContain('already exists')
  })

  it('counts as a write, so "I changed the name" is not flagged', async () => {
    const { skill } = makeSkill()
    expect(
      skill.verifyResponse?.("I've changed the document's name.", [
        { name: RENAME_OPEN_DOCUMENT_TOOL, ok: true },
      ]),
    ).toBeNull()
  })
})

describe('formatWorkRenameResult', () => {
  it('says when a never-saved document was saved, and when the tab kept its draft', () => {
    expect(
      formatWorkRenameResult(report, {
        id: 't3',
        ok: true,
        saved: true,
        name: 'Plan.docx',
        path: '/docs/Plan.docx',
      }),
    ).toContain('it had never been saved, so it was saved as "Plan.docx" at /docs/Plan.docx')
    expect(
      formatWorkRenameResult(report, {
        id: 't3',
        ok: true,
        saved: true,
        name: 'Plan.docx',
        adopted: false,
      }),
    ).toContain('still shows the unsaved draft')
  })
})
