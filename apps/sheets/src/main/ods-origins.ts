/**
 * A converted .ods copy's own session file (a temp path, unique per open: a
 * fresh UUID directory) → the .ods it came from. Keyed by the session's
 * file, never by the suggested .xlsx name: two workbooks opened from
 * Report.ods and Report.xls share that name, and one must never be offered
 * the other's original as its Save As target.
 */
const origins = new Map<string, string>()

export function rememberOdsOrigin(sessionPath: string, originalPath: string): void {
  // a template saves as a document beside it
  origins.set(sessionPath, originalPath.replace(/\.ots$/i, '.ods'))
}

export function odsOriginFor(sessionPath: string): string | undefined {
  return origins.get(sessionPath)
}
