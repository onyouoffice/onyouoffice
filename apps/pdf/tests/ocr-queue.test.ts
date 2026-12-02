import { describe, expect, it } from 'vitest'
import { OcrCancelledError, OcrQueue } from '../src/main/ocr-queue'

/** a task the test settles by hand; records start order and its abort signal */
function gate(log: string[], name: string) {
  let release!: (v: string) => void
  let signal!: AbortSignal
  const task = (s: AbortSignal) => {
    signal = s
    log.push(`start ${name}`)
    return new Promise<string>((resolve, reject) => {
      release = resolve
      s.addEventListener('abort', () => reject(new Error('killed')))
    })
  }
  return { task, release: (v = name) => release(v), signal: () => signal }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('OcrQueue', () => {
  it('runs one page per view at a time, in order', async () => {
    const q = new OcrQueue(2)
    const log: string[] = []
    const a = gate(log, 'a1')
    const b = gate(log, 'a2')
    const first = q.run(1, a.task)
    const second = q.run(1, b.task)
    await tick()
    expect(log).toEqual(['start a1'])
    a.release()
    expect(await first).toBe('a1')
    await tick()
    expect(log).toEqual(['start a1', 'start a2'])
    b.release()
    expect(await second).toBe('a2')
    await tick()
    expect(q.size).toBe(0)
  })

  it('caps helpers across views and lets another view in while one waits', async () => {
    const q = new OcrQueue(2)
    const log: string[] = []
    const jobs = [gate(log, 'v1'), gate(log, 'v1b'), gate(log, 'v2'), gate(log, 'v3')]
    const runs = [
      q.run(1, jobs[0]!.task),
      q.run(1, jobs[1]!.task),
      q.run(2, jobs[2]!.task),
      q.run(3, jobs[3]!.task),
    ]
    await tick()
    // view 1's second page waits behind its first; view 2 takes the other slot
    expect(log).toEqual(['start v1', 'start v2'])
    jobs[0]!.release()
    await runs[0]
    await tick()
    // the freed slot goes to the oldest runnable job: view 1's second page
    expect(log).toEqual(['start v1', 'start v2', 'start v1b'])
    jobs[2]!.release()
    jobs[1]!.release()
    await Promise.all([runs[1], runs[2]])
    await tick()
    expect(log.at(-1)).toBe('start v3')
    jobs[3]!.release()
    await runs[3]
  })

  it('cancel aborts the running page and drops the queued ones of that view only', async () => {
    const q = new OcrQueue(1)
    const log: string[] = []
    const running = gate(log, 'r')
    const queued = gate(log, 'q')
    const other = gate(log, 'o')
    const r = q.run(1, running.task)
    const qd = q.run(1, queued.task)
    const o = q.run(2, other.task)
    await tick()
    q.cancel(1)
    expect(running.signal().aborted).toBe(true)
    await expect(r).rejects.toBeInstanceOf(OcrCancelledError)
    await expect(qd).rejects.toBeInstanceOf(OcrCancelledError)
    await tick()
    expect(log).toEqual(['start r', 'start o'])
    other.release()
    expect(await o).toBe('o')
  })

  it('a cancelled page that still resolves is reported as cancelled', async () => {
    const q = new OcrQueue(1)
    const p = q.run(1, async () => 'late')
    q.cancel(1)
    await expect(p).rejects.toBeInstanceOf(OcrCancelledError)
  })

  it('passes task errors through and keeps going', async () => {
    const q = new OcrQueue(1)
    await expect(
      q.run(1, () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect(await q.run(1, async () => 'next')).toBe('next')
  })

  it('cancelAll empties the queue', async () => {
    const q = new OcrQueue(2)
    const log: string[] = []
    const runs = [1, 2, 3].map((k) => q.run(k, gate(log, String(k)).task))
    q.cancelAll()
    for (const r of runs) await expect(r).rejects.toBeInstanceOf(OcrCancelledError)
    await tick()
    expect(q.size).toBe(0)
  })
})
