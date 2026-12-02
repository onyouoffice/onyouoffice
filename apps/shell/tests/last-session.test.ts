import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createSessionDocumentsPersister,
  launchPathsWithLastSession,
  planLastSessionRestore,
  readLastSessionDocuments,
  settledRestoreWrite,
} from '../src/main/last-session'

const all = () => true

describe('readLastSessionDocuments', () => {
  it('keeps absolute string paths once, in order', () => {
    expect(
      readLastSessionDocuments({
        lastSessionDocuments: ['/a.docx', 'relative.docx', 7, null, '/b.xlsx', '/a.docx'],
      }),
    ).toEqual(['/a.docx', '/b.xlsx'])
  })

  it('treats a missing or malformed value as no documents', () => {
    expect(readLastSessionDocuments({})).toEqual([])
    expect(readLastSessionDocuments({ lastSessionDocuments: '/a.docx' })).toEqual([])
  })

  it('caps a hand-edited list', () => {
    const many = Array.from({ length: 500 }, (_, i) => `/doc-${i}.md`)
    expect(readLastSessionDocuments({ lastSessionDocuments: many })).toHaveLength(50)
  })
})

describe('launchPathsWithLastSession', () => {
  const saved = { lastSessionDocuments: ['/a.docx', '/gone.pptx', '/b.xlsx'] }

  it('opens only the launch paths once switched off', () => {
    const settings = { ...saved, restoreLastSession: false }
    expect(launchPathsWithLastSession(settings, ['/c.pdf'], all)).toEqual(['/c.pdf'])
  })

  it('restores by default: existing documents first, then the launch paths, without duplicates', () => {
    const settings = saved
    const exists = (p: string) => p !== '/gone.pptx'
    expect(launchPathsWithLastSession(settings, ['/b.xlsx', '/c.pdf'], exists)).toEqual([
      '/a.docx',
      '/b.xlsx',
      '/c.pdf',
    ])
  })
})

/** Settings as JSON keeps them: writing `undefined` removes a key. */
function apply(settings: Record<string, unknown>, update: Record<string, unknown> | null) {
  return JSON.parse(JSON.stringify({ ...settings, ...(update ?? {}) })) as Record<string, unknown>
}

describe('planLastSessionRestore: the list survives the restore (genoffice#2891)', () => {
  const saved = { lastSessionDocuments: ['/a.docx', '/gone.pptx', '/b.xlsx'] }
  const exists = (p: string) => p !== '/gone.pptx'

  it('keeps the saved list while the documents open and marks the restore as running', () => {
    const plan = planLastSessionRestore(saved, ['/c.pdf'], exists)
    expect(plan.paths).toEqual(['/a.docx', '/b.xlsx', '/c.pdf'])
    // only these are already saved; the launch's own file still has to be written
    expect(plan.restored).toEqual(['/a.docx', '/b.xlsx'])
    expect(plan.armed).toBe(true)
    expect(plan.dropped).toBe(false)
    const after = apply(saved, plan.before)
    // the regression: the list used to be erased before anything opened
    expect(after.lastSessionDocuments).toEqual(saved.lastSessionDocuments)
    expect(after.lastSessionRestoreInFlight).toBe(true)
    expect(after.lastSessionRestoreFailures).toBe(0)
  })

  it('a restore that survived leaves the list and no mark', () => {
    const running = apply(saved, planLastSessionRestore(saved, [], exists).before)
    const settled = apply(running, settledRestoreWrite())
    expect(settled).toEqual(saved)
    // and the next launch restores it again as a fresh restore
    const next = planLastSessionRestore(settled, [], exists)
    expect(next.paths).toEqual(['/a.docx', '/b.xlsx'])
    expect(apply(settled, next.before).lastSessionRestoreFailures).toBe(0)
  })

  it('one crashed restore retries the same documents; a second in a row drops the list', () => {
    let settings = apply(saved, planLastSessionRestore(saved, [], exists).before)
    // crash: nothing cleared the mark
    const retry = planLastSessionRestore(settings, [], exists)
    expect(retry.paths).toEqual(['/a.docx', '/b.xlsx'])
    expect(retry.armed).toBe(true)
    expect(retry.dropped).toBe(false)
    settings = apply(settings, retry.before)
    expect(settings.lastSessionRestoreFailures).toBe(1)
    expect(settings.lastSessionDocuments).toEqual(saved.lastSessionDocuments)
    // crash again
    const dropped = planLastSessionRestore(settings, ['/c.pdf'], exists)
    expect(dropped.paths).toEqual(['/c.pdf'])
    expect(dropped.armed).toBe(false)
    expect(dropped.dropped).toBe(true)
    settings = apply(settings, dropped.before)
    expect(settings).toEqual({})
  })

  it('a retry that survives resets the count', () => {
    let settings = apply(saved, planLastSessionRestore(saved, [], exists).before)
    settings = apply(settings, planLastSessionRestore(settings, [], exists).before)
    expect(settings.lastSessionRestoreFailures).toBe(1)
    settings = apply(settings, settledRestoreWrite())
    // a later crashed restore is the first failure again, not the second
    settings = apply(settings, planLastSessionRestore(settings, [], exists).before)
    const plan = planLastSessionRestore(settings, [], exists)
    expect(plan.dropped).toBe(false)
    expect(plan.paths).toEqual(['/a.docx', '/b.xlsx'])
  })

  it('does not mark anything when there is nothing to restore, and keeps the list', () => {
    const missing = { lastSessionDocuments: ['/gone.pptx'] }
    const plan = planLastSessionRestore(missing, ['/c.pdf'], exists)
    expect(plan).toEqual({
      paths: ['/c.pdf'],
      restored: [],
      before: null,
      armed: false,
      dropped: false,
    })
    expect(planLastSessionRestore({}, [], exists).before).toBeNull()
    // a stale mark is cleared, the list stays
    const stale = { ...missing, lastSessionRestoreInFlight: true, lastSessionRestoreFailures: 0 }
    expect(apply(stale, planLastSessionRestore(stale, [], exists).before)).toEqual(missing)
  })

  it('switched off, opens only the launch paths and clears a leftover mark', () => {
    const off = { ...saved, restoreLastSession: false, lastSessionRestoreInFlight: true }
    const plan = planLastSessionRestore(off, ['/c.pdf'], exists)
    expect(plan.paths).toEqual(['/c.pdf'])
    expect(plan.armed).toBe(false)
    expect(apply(off, plan.before)).toEqual({ ...saved, restoreLastSession: false })
    expect(planLastSessionRestore({ restoreLastSession: false }, [], exists).before).toBeNull()
  })

  it('ignores a malformed failure count', () => {
    const odd = { ...saved, lastSessionRestoreInFlight: true, lastSessionRestoreFailures: 'x' }
    const plan = planLastSessionRestore(odd, [], exists)
    expect(plan.dropped).toBe(false)
    expect(apply(odd, plan.before).lastSessionRestoreFailures).toBe(1)
  })
})

describe('createSessionDocumentsPersister', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  function setup(initial: string[] | null = ['/a.docx']) {
    vi.useFakeTimers()
    let open: string[] | null = initial
    const writes: string[][] = []
    const persister = createSessionDocumentsPersister({
      delayMs: 1000,
      snapshot: () => open,
      write: (paths) => writes.push(paths),
    })
    return {
      persister,
      writes,
      setOpen: (paths: string[] | null) => {
        open = paths
      },
    }
  }

  it('writes the open documents after a quiet period, once per burst', () => {
    const { persister, writes, setOpen } = setup()
    persister.schedule()
    setOpen(['/a.docx', '/b.xlsx'])
    persister.schedule()
    vi.advanceTimersByTime(999)
    expect(writes).toEqual([])
    vi.advanceTimersByTime(1)
    expect(writes).toEqual([['/a.docx', '/b.xlsx']])
  })

  it('skips a list that did not change, and what the launch itself opened', () => {
    const { persister, writes, setOpen } = setup()
    persister.prime(['/a.docx'])
    persister.schedule()
    vi.runAllTimers()
    expect(writes).toEqual([])
    setOpen(['/a.docx', '/a.docx', '/b.xlsx'])
    persister.schedule()
    vi.runAllTimers()
    persister.schedule()
    vi.runAllTimers()
    expect(writes).toEqual([['/a.docx', '/b.xlsx']])
    // prime(null) forgets: the next flush writes even an unchanged list
    persister.prime(null)
    persister.flush()
    expect(writes).toHaveLength(2)
  })

  it('primed with the restored documents only, a file the launch opened is still written', () => {
    const { persister, writes, setOpen } = setup()
    // nothing restored, the user double-clicked X.docx: its tab change scheduled a write
    setOpen(['/x.docx'])
    persister.schedule()
    persister.prime(planLastSessionRestore({}, ['/x.docx'], () => true).restored)
    vi.runAllTimers()
    expect(writes).toEqual([['/x.docx']])
    // saved [a, b] plus a launch file: the restored part alone is already on disk
    const saved = { lastSessionDocuments: ['/a.docx', '/b.xlsx'] }
    const plan = planLastSessionRestore(saved, ['/x.docx'], () => true)
    setOpen(['/a.docx', '/b.xlsx', '/x.docx'])
    persister.schedule()
    persister.prime(plan.restored)
    vi.runAllTimers()
    expect(writes.at(-1)).toEqual(['/a.docx', '/b.xlsx', '/x.docx'])
  })

  it('writes nothing while the snapshot says no (setting off, restore running, window gone)', () => {
    const { persister, writes, setOpen } = setup(null)
    persister.schedule()
    vi.runAllTimers()
    persister.flush()
    expect(writes).toEqual([])
    // a closing window's empty list must not overwrite the saved one
    setOpen(['/a.docx'])
    persister.schedule()
    persister.cancel()
    vi.runAllTimers()
    expect(writes).toEqual([])
  })

  it('keeps trying after a failed write', () => {
    vi.useFakeTimers()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let fail = true
    const writes: string[][] = []
    const persister = createSessionDocumentsPersister({
      delayMs: 10,
      snapshot: () => ['/a.docx'],
      write: (paths) => {
        if (fail) throw new Error('disk full')
        writes.push(paths)
      },
    })
    persister.flush()
    fail = false
    persister.flush()
    expect(writes).toEqual([['/a.docx']])
    warn.mockRestore()
  })
})
