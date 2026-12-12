import { afterEach, beforeEach, vi } from 'vitest'
import type { CloudTokenSet, CloudTokenStore } from '../../src/cloud-drive'

export interface RecordedCall {
  url: string
  init: RequestInit
}

/** Fetch stub: records every call and answers through `handler`. */
export function mockFetch(
  handler: (url: string, init: RequestInit) => Response | Promise<Response>,
) {
  const calls: RecordedCall[] = []
  const fn = vi.fn(async (input: string, init: RequestInit = {}) => {
    calls.push({ url: input, init })
    return handler(input, init)
  })
  return { fetch: fn, calls }
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function formOf(init: RequestInit): URLSearchParams {
  return new URLSearchParams(String(init.body ?? ''))
}

export function memoryStore(initial: CloudTokenSet | null = null) {
  let value: CloudTokenSet | null = initial
  const store: CloudTokenStore & {
    saves: CloudTokenSet[]
    clears: number
    peek(): CloudTokenSet | null
  } = {
    saves: [],
    clears: 0,
    peek: () => value,
    async load() {
      return value ? { ...value } : null
    },
    async save(t) {
      store.saves.push(t)
      value = { ...t }
    },
    async clear() {
      store.clears++
      value = null
    },
  }
  return store
}

/**
 * Any real network call fails loudly: only the local loopback server may be
 * reached through the global fetch.
 */
export function guardNetwork(): void {
  const realFetch = globalThis.fetch
  beforeEach(() => {
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      )
      if (url.hostname !== '127.0.0.1')
        throw new Error(`Unexpected network call to ${url.hostname}`)
      return realFetch(input, init)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
}
