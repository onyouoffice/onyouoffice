import { describe, expect, it, vi } from 'vitest'
import { pollOnyouDevice, type OnyouDeviceResult } from '../src/main/onyou-device'

describe('Onyou AI device approval', () => {
  it('honors the relay interval and Retry-After before accepting a session', async () => {
    const waiting: number[] = []
    const responses = [
      new Response(null, { status: 428 }),
      new Response(null, { status: 429, headers: { 'Retry-After': '12' } }),
      Response.json({ account_id: 'reader', access_token: 'fixture-session', expires_in: 3600 }),
    ]
    const result = await pollOnyouDevice({
      intervalMs: 5000,
      expiresAt: 30000,
      now: () => 0,
      sleep: async (ms) => {
        waiting.push(ms)
      },
      exchange: async () => responses.shift()!,
      signal: new AbortController().signal,
    })
    expect(waiting).toEqual([5000, 5000, 12000])
    expect(result).toMatchObject({ status: 'approved', accountId: 'reader', expiresAt: 3600000 })
  })

  it('never accepts a server response after local cancellation', async () => {
    const abort = new AbortController()
    const revoke = vi.fn()
    const result: OnyouDeviceResult = await pollOnyouDevice({
      intervalMs: 5000,
      expiresAt: 30000,
      now: () => 0,
      sleep: async () => {},
      exchange: async () => {
        abort.abort()
        return Response.json({
          account_id: 'reader',
          access_token: 'late-session',
          expires_in: 3600,
        })
      },
      revoke,
      signal: abort.signal,
    })
    expect(result).toEqual({ status: 'cancelled' })
    expect(revoke).toHaveBeenCalledWith('late-session')
  })

  it('ends a locked or expired challenge without starting a new one', async () => {
    const exchange = vi.fn(async () => new Response(null, { status: 400 }))
    expect(
      await pollOnyouDevice({
        intervalMs: 5000,
        expiresAt: 30000,
        now: () => 0,
        sleep: async () => {},
        exchange,
        signal: new AbortController().signal,
      }),
    ).toEqual({ status: 'expired' })
    expect(exchange).toHaveBeenCalledTimes(1)
  })
})
