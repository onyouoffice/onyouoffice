/**
 * Print through the system dialog in a hidden window that runs in its own
 * in-memory capture session: the document is the user's own HTML, but it may
 * come from anywhere, and printing must not let it reach the network, use the
 * app's granted permissions or read the app session's storage.
 *
 * Scripts stay on: the readiness probe (fonts and images decoded) runs through
 * executeJavaScript, which Chromium refuses under `javascript: false`, and the
 * printout should match the preview for script-built content. The session
 * contains them instead (packages/html2docx/src/drivers/capture-session.ts).
 */
import { printHtmlDocument, type PrintDialogOutcome } from '@genoffice/electron-utils/print-window'
import type { CaptureProtocolHandler } from '../../../../packages/html2docx/src/drivers/capture-session'
import { openCaptureWindow } from '../../../../packages/html2docx/src/drivers/electron-capture-session'

/** Reserved for the print window; never shared with the export or the app. */
export const HTML_PRINT_PARTITION = 'onyou-html-print'

/**
 * Print `html` (the final document, base href already set) with `protocols`
 * served in the print session, e.g. html-asset:// for relative assets.
 */
export async function printHtmlIsolated(
  html: string,
  protocols: Readonly<Record<string, CaptureProtocolHandler>>,
): Promise<PrintDialogOutcome> {
  let win: Awaited<ReturnType<typeof openCaptureWindow>>
  try {
    win = await openCaptureWindow({ partition: HTML_PRINT_PARTITION, protocols })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
  // printHtmlDocument destroys the window on every path, which releases and
  // (as the last user) wipes the print session
  return printHtmlDocument({
    html,
    window: win,
    fileName: 'print.html',
    dirPrefix: 'genoffice-html-print-',
  })
}
