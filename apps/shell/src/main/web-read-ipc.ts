// read_url for the Shell chat: the renderer names a URL, this process fetches
// it through the SSRF-guarded reader (public addresses only, pinned sockets,
// bounded size and time). The renderer never touches the network itself.
import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { readUrl, ReadUrlError, type ReadUrlOptions } from '@genoffice/agent-core/web-read/node'
import { READ_URL_INPUT_MAX_CHARS } from '@genoffice/agent-core/web-read'
import { WEB_READ_CHANNELS, type WebReadResponse } from '../shared/web-read-api'

export function fromMainFrame(event: IpcMainInvokeEvent): boolean {
  return !event.sender.isDestroyed() && event.senderFrame === event.sender.mainFrame
}

export interface WebReadIpcDeps {
  /** the reader; tests inject a stub */
  read?: (url: string, options: ReadUrlOptions) => ReturnType<typeof readUrl>
}

export async function handleWebRead(
  event: IpcMainInvokeEvent,
  input: unknown,
  deps: WebReadIpcDeps = {},
): Promise<WebReadResponse> {
  if (!fromMainFrame(event)) throw new Error('web read is only available to the main frame')
  const raw = (input as { url?: unknown } | null)?.url
  const url = typeof raw === 'string' ? raw.trim() : ''
  if (!url || url.length > READ_URL_INPUT_MAX_CHARS) {
    return { ok: false, code: 'invalid_url', message: 'url must be a non-empty http(s) URL' }
  }
  const controller = new AbortController()
  const sender = event.sender
  const abort = () => controller.abort()
  sender.once('destroyed', abort)
  try {
    const page = await (deps.read ?? readUrl)(url, { signal: controller.signal })
    return {
      ok: true,
      page: {
        url: page.url,
        finalUrl: page.finalUrl,
        title: page.title,
        contentType: page.contentType,
        text: page.text,
        totalChars: page.totalChars,
        truncated: page.truncated,
        redirects: page.redirects,
        bytesTruncated: page.bytesTruncated,
      },
    }
  } catch (error) {
    const code = error instanceof ReadUrlError ? error.code : 'network'
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, code, message }
  } finally {
    sender.removeListener('destroyed', abort)
  }
}

export function registerWebReadIpc(deps: WebReadIpcDeps = {}): void {
  ipcMain.handle(WEB_READ_CHANNELS.read, (event, input: unknown) =>
    handleWebRead(event, input, deps),
  )
}
