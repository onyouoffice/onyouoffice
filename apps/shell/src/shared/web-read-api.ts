/**
 * read_url across the process boundary: the renderer's chat skill asks, the
 * main process fetches through the SSRF-guarded reader. Types only, so the
 * preload and renderer bundles never pull in Node code.
 */
import type { ReadUrlPage } from '@genoffice/agent-core/web-read'

export const WEB_READ_CHANNELS = {
  read: 'onyou:web-read',
} as const

export type WebReadResponse =
  { ok: true; page: ReadUrlPage } | { ok: false; code: string; message: string }

export interface WebReadApi {
  /** fetch one public page; rejects with a plain message the model can read */
  readUrl(url: string): Promise<ReadUrlPage>
}
