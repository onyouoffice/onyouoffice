import type { InitialPromptSource } from '@genoffice/ui'

/**
 * When a Sheets tab may take the Home request it was opened for. A tab backed
 * by a workbook waits for that workbook; a tab that starts as an in-memory
 * blank (the last-resort "new spreadsheet" path, when no file could be
 * written) waits only for the grid to settle with nothing queued — it never
 * gets a workbook, and gating it on one stranded the request.
 */
export function sheetsInitialPromptReady(state: {
  settingsLoaded: boolean
  hasWorkbook: boolean
  openingWorkbook: boolean
  /** mounted, and the shell had no workbook queued for this view */
  blankSettled: boolean
}): boolean {
  if (!state.settingsLoaded || state.openingWorkbook) return false
  return state.hasWorkbook || state.blankSettled
}

/**
 * The take, held back while a workbook is on its way: a pre-booted view
 * settles as a blank and only then gets the new tab's workbook queued, so a
 * take right then would run the request on a grid that is about to be
 * replaced. Declining leaves the request in the shell; the open flips the
 * readiness off and on again, and the gate takes it then.
 */
export function guardInitialPromptSource(
  source: InitialPromptSource | undefined,
  workbookIncoming: () => Promise<boolean>,
): InitialPromptSource | undefined {
  if (!source?.takeInitialPrompt) return source
  const take = source.takeInitialPrompt.bind(source)
  return {
    ...(source.onInitialPromptAvailable
      ? { onInitialPromptAvailable: source.onInitialPromptAvailable.bind(source) }
      : {}),
    takeInitialPrompt: async () => {
      if (await workbookIncoming().catch(() => false)) return null
      return take()
    },
  }
}
