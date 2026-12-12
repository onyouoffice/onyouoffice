import { describe, expect, it } from 'vitest'
import type { OpenDocumentItem, WorkDocument, WorkTaskResult } from '@genoffice/agent-core'
import { failedOpens, updateFailedEdits, writingStatus } from '../src/renderer/src/file-retry'

const docs: WorkDocument[] = (['docs', 'sheets', 'slides'] as const).map((kind, i) => ({
  id: String(i),
  title: 'Report',
  kind,
  worker: true,
  position: 'background',
}))
const tasks = docs.map(({ id }) => ({ id, instruction: 'Original instruction ' + id }))
const items: OpenDocumentItem[] = (['docx', 'xlsx', 'pptx'] as const).map((kind, i) => ({
  kind,
  title: 'Report',
  brief: 'Original brief ' + i,
}))

describe('single-file retry', () => {
  it('matches the exact tab even if names match and results arrive out of order', () => {
    const failed = updateFailedEdits(
      [],
      tasks,
      [
        { id: '2', ok: true },
        { id: '0', ok: true },
        { id: '1', ok: false },
      ],
      docs,
    )
    expect(failed).toEqual([{ type: 'edit', title: 'Report', task: tasks[1] }])
    expect(updateFailedEdits(failed, [tasks[1]!], [{ id: '1', ok: true }], docs)).toEqual([])
  })
  it('keeps other failures and replaces an older instruction for the same tab', () => {
    const failed = updateFailedEdits(
      [],
      tasks,
      tasks.map(({ id }) => ({ id, ok: false })),
      docs,
    )
    const next = updateFailedEdits(
      failed,
      [{ id: '1', instruction: 'New' }],
      [{ id: '1', ok: false }],
      docs,
    )
    expect(next).toEqual([
      failed[0],
      failed[2],
      { type: 'edit', title: 'Report', task: { id: '1', instruction: 'New' } },
    ])
  })
  it.each<Partial<WorkTaskResult>>([
    { changes: 1 },
    { cancelled: true },
    { timedOut: true },
    { handBack: true },
  ])('skips unsafe or stopped work %o', (extra) => {
    expect(updateFailedEdits([], tasks, [{ id: '1', ok: false, ...extra }], docs)).toEqual([])
  })
  it('retains only the unopened item including its original brief', () => {
    expect(failedOpens(items, { opened: 2, split: false, failedIndices: [1] })).toEqual([
      { type: 'open', title: 'Report', item: items[1] },
    ])
    expect(failedOpens(items, { opened: 0, split: false })).toHaveLength(3)
    expect(failedOpens(items, { opened: 3, split: false })).toEqual([])
  })
  it('does not guess when the failed positions are missing or invalid', () => {
    for (const failedIndices of [[], [1, 1], [0, 2], [4], [-1], [0.5]]) {
      expect(failedOpens(items, { opened: 2, split: false, failedIndices })).toEqual([])
    }
  })
})
it('distinguishes an opened but untouched file from completed and partial edits', () => {
  const results = [
    { id: '2', ok: false, changes: 1 },
    { id: '0', ok: true, changes: 2 },
    { id: '1', ok: true, changes: 0 },
  ]
  expect(writingStatus(['0', null, '2', '1', 'missing'], results)).toEqual([
    'changed',
    'unopened',
    'partial',
    'unchanged',
    'unknown',
  ])
  expect(updateFailedEdits([], tasks, results, docs, true)).toEqual([
    { type: 'edit', task: tasks[1], title: 'Report', creation: true },
  ])
})
it('does not offer to replay ambiguous or interrupted writes', () => {
  const results = [
    { id: '0', ok: false },
    { id: '1', ok: false, timedOut: true, changes: 0 },
    { id: '2', ok: false, cancelled: true, changes: 0 },
  ]
  expect(updateFailedEdits([], tasks, results, docs, true)).toEqual([])
  expect(writingStatus(['0', '1', '2'], results)).toEqual(['unknown', 'unknown', 'unknown'])
})
