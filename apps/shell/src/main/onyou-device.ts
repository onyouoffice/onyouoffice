import { setTimeout as delay } from 'node:timers/promises'

export type OnyouDeviceResult =
  | {
      status: 'approved'
      accountId: string
      accessToken: string
      expiresAt: number
      /** the account's address, when the relay names it (optional in the token answer) */
      email?: string
    }
  | { status: 'cancelled' | 'expired' | 'restricted' | 'error' }

export function retryDelay(header: string | null, time: number): number {
  if (!header) return 0
  if (/^\d+$/.test(header)) return Number(header) * 1000
  return Math.max(0, Date.parse(header) - time) || 0
}

export async function pollOnyouDevice({
  expiresAt,
  intervalMs,
  exchange,
  signal,
  revoke,
  now = Date.now,
  sleep = (ms) => delay(ms, undefined, { signal }),
}: {
  expiresAt: number
  intervalMs: number
  exchange: () => Promise<Response>
  signal: AbortSignal
  revoke?: (access: string) => void
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}): Promise<OnyouDeviceResult> {
  let wait = intervalMs
  while (!signal.aborted && now() < expiresAt) {
    try {
      await sleep(Math.min(wait, expiresAt - now()))
    } catch {
      break
    }
    if (signal.aborted || now() >= expiresAt) break
    let response: Response
    try {
      response = await exchange()
    } catch {
      wait = Math.min(30_000, wait * 2)
      continue
    }
    if (response.ok) {
      const body = await response.json().catch(() => null)
      if (
        !body ||
        typeof body.account_id !== 'string' ||
        !body.account_id ||
        typeof body.access_token !== 'string' ||
        !body.access_token ||
        !Number.isInteger(body.expires_in) ||
        body.expires_in <= 0 ||
        body.expires_in > 30 * 86400
      )
        return { status: 'error' }
      if (signal.aborted || now() >= expiresAt) {
        revoke?.(body.access_token)
        break
      }
      const email =
        typeof body.email === 'string' && body.email.length <= 254 && body.email.includes('@')
          ? body.email
          : undefined
      return {
        status: 'approved',
        accountId: body.account_id,
        accessToken: body.access_token,
        expiresAt: now() + body.expires_in * 1000,
        ...(email && { email }),
      }
    }
    await response.body?.cancel().catch(() => {})
    if (response.status === 428 || response.status === 429) {
      wait = Math.max(intervalMs, retryDelay(response.headers.get('Retry-After'), now()))
      continue
    }
    if (response.status === 400 || response.status === 410) return { status: 'expired' }
    if (response.status === 403) return { status: 'restricted' }
    if (response.status >= 500) {
      wait = Math.min(30_000, wait * 2)
      continue
    }
    return { status: 'error' }
  }
  return { status: signal.aborted ? 'cancelled' : 'expired' }
}
