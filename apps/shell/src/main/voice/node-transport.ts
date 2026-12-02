/**
 * A download transport over Node's http/https, following redirects (Hugging Face answers
 * model URLs with a redirect to its CDN). Used by tests and the dev smoke test; the app
 * itself downloads through Electron's `net` so system proxies apply.
 */
import http from 'node:http'
import https from 'node:https'
import type { DownloadTransport, TransportResponse } from './download-utils'

const MAX_REDIRECTS = 5

export const nodeTransport: DownloadTransport = (url, headers) => {
  let current: http.ClientRequest | null = null
  let aborted = false
  const response = new Promise<TransportResponse>((resolve, reject) => {
    const go = (target: string, redirects: number) => {
      if (aborted) return
      const lib = target.startsWith('https:') ? https : http
      current = lib.get(target, { headers }, (res) => {
        const status = res.statusCode ?? 0
        const location = res.headers.location
        if (status >= 300 && status < 400 && location) {
          res.resume()
          if (redirects >= MAX_REDIRECTS) {
            reject(new Error('Too many redirects'))
            return
          }
          go(new URL(location, target).toString(), redirects + 1)
          return
        }
        resolve({ statusCode: status, headers: res.headers, body: res })
      })
      current.on('error', reject)
    }
    go(url, 0)
  })
  return {
    response,
    abort() {
      aborted = true
      current?.destroy()
    },
  }
}
