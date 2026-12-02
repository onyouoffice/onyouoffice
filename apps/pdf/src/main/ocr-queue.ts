/**
 * Scheduling for page OCR in the main process. Each page runs a platform
 * helper process for seconds; the queue keeps one page per view (key) in
 * flight, caps the helpers running at once across all views, and lets a view
 * drop its work when its tab closes, reloads or switches documents.
 *
 * No Electron imports: the handler in pdf-main.ts keys it by webContents id,
 * and tests drive it with plain promises.
 */

/** Thrown (rejected) for work a cancel removed, queued or in flight */
export class OcrCancelledError extends Error {
  constructor() {
    super('ocr: cancelled')
    this.name = 'OcrCancelledError'
  }
}

interface Job {
  key: number
  task: (signal: AbortSignal) => Promise<unknown>
  controller: AbortController
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
}

export class OcrQueue {
  private readonly waiting: Job[] = []
  private readonly running = new Set<Job>()

  /** @param concurrency helpers allowed at once across every key (at least 1) */
  constructor(private readonly concurrency = 2) {}

  /** Queue `task` for `key`. Tasks of one key run one at a time in the order
      they were queued; the signal fires when the key is cancelled. */
  run<T>(key: number, task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({
        key,
        task,
        controller: new AbortController(),
        resolve: resolve as (value: unknown) => void,
        reject,
      })
      this.pump()
    })
  }

  /** Drop the key's queued work and abort what it has in flight. Both reject
      with OcrCancelledError. */
  cancel(key: number): void {
    for (let i = this.waiting.length - 1; i >= 0; i -= 1) {
      const job = this.waiting[i]!
      if (job.key !== key) continue
      this.waiting.splice(i, 1)
      job.reject(new OcrCancelledError())
    }
    for (const job of this.running) if (job.key === key) job.controller.abort()
  }

  /** Cancel every key (app quit) */
  cancelAll(): void {
    for (const key of new Set([...this.waiting, ...this.running].map((job) => job.key))) {
      this.cancel(key)
    }
  }

  /** Jobs queued or running, for tests and diagnostics */
  get size(): number {
    return this.waiting.length + this.running.size
  }

  private pump(): void {
    while (this.running.size < Math.max(1, this.concurrency)) {
      const busy = new Set([...this.running].map((job) => job.key))
      const next = this.waiting.findIndex((job) => !busy.has(job.key))
      if (next < 0) return
      const [job] = this.waiting.splice(next, 1)
      this.start(job!)
    }
  }

  private start(job: Job): void {
    this.running.add(job)
    let work: Promise<unknown>
    try {
      work = job.task(job.controller.signal)
    } catch (err) {
      work = Promise.reject(err)
    }
    work
      .then(
        (value) => {
          if (job.controller.signal.aborted) job.reject(new OcrCancelledError())
          else job.resolve(value)
        },
        (err: unknown) => {
          job.reject(job.controller.signal.aborted ? new OcrCancelledError() : err)
        },
      )
      .finally(() => {
        this.running.delete(job)
        this.pump()
      })
  }
}
