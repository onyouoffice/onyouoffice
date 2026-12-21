/**
 * What a save compares over its save window: from the moment a Save reads the edit journal until the tab
 * has reopened on the file it wrote.
 *
 * The save IPC writes the journal as it stood when the save started, retires
 * the session the tab was on and hands back a fresh one over the written
 * file; the tab then has to reopen on it. Only plain cell edits made in the
 * meantime survive that reopen (carryLateJournalCells). Everything else the
 * journal records — row and column changes, merges, sizes, filters, sorts,
 * conditional formats, validation, notes, names, sheet changes — goes with
 * the old session.
 *
 * Change batches (AI, MCP, ribbon dialogs) never run inside the window: they
 * wait for the save, and the save waits for a batch already applying
 * (App.tsx). For whatever else moves in it, the save compares what it cannot
 * carry before and after and reports the loss instead of claiming the
 * workbook is saved.
 */
import type { EditJournal } from './edit-journal'
import type { LazyWorkbookState } from './univer-state'

/// 53-bit FNV-1a-style digest; long strings (picture data) enter the
/// signature as length + digest so it stays small yet changes with any edit.
function digest(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at)
    h1 = Math.imul(h1 ^ code, 0x01000193)
    h2 = Math.imul(h2 ^ code, 0x5bd1e995)
  }
  return `${text.length}:${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`
}

function compact(_key: string, value: unknown): unknown {
  if (value instanceof Map) return [...value]
  if (value instanceof Set) return [...value]
  if (typeof value === 'string' && value.length > 256) return digest(value)
  return value
}

interface SeriesRefs {
  readonly valuesRef?: string | undefined
  readonly categoriesRef?: string | undefined
}

/// A chart edit without what the live chart sync writes whenever a cell in
/// a series range is typed over: the cached values, and the refs restated
/// unchanged from the chart in the file. That cache follows the carried
/// cells; a series pointed at another range is a real edit and stays.
function chartEditWithoutCache(
  edit: { series?: readonly object[] | undefined; seriesSet?: readonly SeriesRefs[] | undefined },
  fileSeries: readonly SeriesRefs[] | undefined,
): object | null {
  // the refs the sync restates are the chart's current ones: a replaced
  // series set if the session has one, else the file's
  const baseSeries = edit.seriesSet ?? fileSeries
  const series = (edit.series ?? [])
    .map((entry) => {
      const {
        values: _values,
        categories: _categories,
        ...rest
      } = entry as SeriesRefs & { index?: number; values?: unknown; categories?: unknown }
      const file = rest.index === undefined ? undefined : baseSeries?.[rest.index]
      const kept: Record<string, unknown> = { ...rest }
      if (file && kept.valuesRef === file.valuesRef) delete kept.valuesRef
      if (file && kept.categoriesRef === file.categoriesRef) delete kept.categoriesRef
      return kept
    })
    .filter((entry) => Object.keys(entry).some((key) => key !== 'index'))
  const { series: _series, ...rest } = edit
  const kept = series.length > 0 ? { ...rest, series } : rest
  return Object.keys(kept).length > 0 ? kept : null
}

/// What the save window compares besides the journal: the charts as the
/// file has them (to tell a refreshed cache from an edit) and the live
/// allow-edit ranges the save snapshots for dirty sheets.
export interface UncarriedContext {
  readonly fileVisuals?:
    | readonly {
        chartPath?: string | undefined
        chart?: { series: readonly SeriesRefs[] } | undefined
      }[]
    | undefined
  readonly protectedRanges?: ReadonlyMap<string, unknown> | undefined
}

// Saving and reviewing a workbook must both distinguish recalculated
// chart values from a change to the underlying series references.
export function uncarriedSignature(state: LazyWorkbookState): string {
  return uncarriedJournalSignature(state.editJournal, {
    fileVisuals: state.file.visuals,
    protectedRanges: state.sheetProtectedRanges,
  })
}

/// Everything the reopen does not carry, as one comparable string. Equal
/// before and after the save window means nothing but plain cell edits
/// happened in it.
export function uncarriedJournalSignature(
  journal: EditJournal,
  context: UncarriedContext = {},
): string {
  const fileSeries = new Map(
    (context.fileVisuals ?? []).flatMap((visual) =>
      visual.chartPath !== undefined && visual.chart
        ? [[visual.chartPath, visual.chart.series] as const]
        : [],
    ),
  )
  const chartEdits = [...journal.chartEdits]
    .map(([path, edit]) => [path, chartEditWithoutCache(edit, fileSeries.get(path))] as const)
    .filter(([, edit]) => edit !== null)
  const visualAdds = journal.visualAdds.map((visual) =>
    visual.chart
      ? {
          ...visual,
          chart: {
            ...visual.chart,
            series: visual.chart.series.map(
              ({ values: _values, categories: _categories, ...series }) => series,
            ),
          },
        }
      : visual,
  )
  const protectedRanges = [...journal.protectedRangesDirty].map((sheetId) => [
    sheetId,
    context.protectedRanges?.get(sheetId) ?? null,
  ])
  return JSON.stringify(
    [
      journal.bulkConstantFills,
      journal.structuralOps,
      chartEdits,
      visualAdds,
      journal.cellImageAdds,
      journal.cellImageRemovals,
      journal.visualEdits,
      journal.tableAdds,
      journal.tableEdits,
      journal.pivotAdds,
      journal.sparklineAdds,
      journal.sheets,
      journal.filterDirty,
      journal.cfDirty,
      journal.dvDirty,
      journal.sheetProtection,
      journal.workbookProtection,
      protectedRanges,
      journal.theme,
      journal.definedNames,
      journal.hyperlinks,
      journal.pageSetup,
      journal.noteDirty,
      journal.notePictures,
      journal.pivotCacheRefresh,
      journal.pivotRefreshUpdates,
    ],
    compact,
  )
}
