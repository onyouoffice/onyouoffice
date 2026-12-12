import type {
  OpenDocumentItem,
  OpenDocumentsResult,
  WorkDocument,
  WorkTask,
  WorkTaskResult,
} from '@genoffice/agent-core'

export type FileRetry =
  | { type: 'open'; title: string; item: OpenDocumentItem }
  | { type: 'edit'; title: string; task: WorkTask; creation?: true }

export function failedOpens(items: OpenDocumentItem[], result: OpenDocumentsResult): FileRetry[] {
  const missing = result.opened === 0 ? items.map((_, i) => i) : (result.failedIndices ?? [])
  // A count alone cannot tell us which documents would be duplicated.
  if (
    missing.length !== items.length - result.opened ||
    new Set(missing).size !== missing.length ||
    missing.some((i) => !Number.isInteger(i) || !items[i])
  )
    return []
  return items.flatMap((item, i) =>
    missing.includes(i) ? [{ type: 'open' as const, title: item.title, item }] : [],
  )
}

// Never replay edits already applied, including partial writes before an error.
export function updateFailedEdits(
  previous: readonly FileRetry[],
  tasks: readonly WorkTask[],
  results: readonly WorkTaskResult[],
  docs: readonly WorkDocument[],
  creation = false,
): FileRetry[] {
  const pending = previous.filter(
    (r) => r.type !== 'edit' || !tasks.some((t) => t.id === r.task.id),
  )
  for (const task of tasks) {
    const result = results.find((r) => r.id === task.id)
    const doc = docs.find((d) => d.id === task.id)
    if (
      !doc ||
      !result ||
      (creation ? result.changes !== 0 : result.ok) ||
      result.cancelled ||
      result.timedOut ||
      result.handBack ||
      (result.changes ?? 0) !== 0
    )
      continue
    pending.push({
      type: 'edit',
      title: doc.title,
      task,
      ...(creation ? { creation: true as const } : {}),
    })
  }
  return pending
}

/** Keep the request index even if a middle tab failed or editors finish out of order. */
export function writingStatus(
  ids: readonly (string | null)[],
  results: readonly WorkTaskResult[],
): NonNullable<OpenDocumentsResult['writing']> {
  return ids.map((id) => {
    if (!id) return 'unopened'
    const result = results.find((r) => r.id === id)
    if (!result) return 'unknown'
    if ((result.changes ?? 0) > 0) return result.ok ? 'changed' : 'partial'
    if (result.cancelled || result.timedOut || result.handBack || result.changes === undefined)
      return 'unknown'
    return 'unchanged'
  })
}
