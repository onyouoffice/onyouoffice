import { describe, expect, it, vi } from 'vitest'
import {
  compactDeckReadout,
  createDocumentWork,
  formatCellGrid,
  HostedRunDispatcher,
  parseA1Range,
  parseHostedRunProgress,
  rangeAddresses,
  readWorkDocument,
  workDocumentsFrom,
  type DocumentReaders,
} from '../src/main/document-work'
import { HOSTED_RUN_CHANNELS, type WorkProgress } from '../src/shared/document-work-api'
import type { OpenDocumentTab, TabSummary } from '../src/shared/tabs-api'

const tab = (
  id: string,
  kind: TabSummary['kind'],
  extra: Partial<TabSummary> = {},
): TabSummary => ({
  id,
  kind,
  title: `T ${id}`,
  closable: id !== 'home',
  active: false,
  ...extra,
})
const doc = (id: string, kind: OpenDocumentTab['kind'], extra: Partial<OpenDocumentTab> = {}) => ({
  id,
  kind,
  title: `T ${id}`,
  active: false,
  dirty: false,
  ...extra,
})

describe('workDocumentsFrom', () => {
  it('places split halves, the front tab and the rest; only this window, workers marked', () => {
    const tabs = [
      tab('home', 'home'),
      tab('t1', 'markdown'),
      tab('t2', 'sheets', { split: 'right', active: true }),
      tab('t3', 'docs', { split: 'left' }),
    ]
    const docs = [
      doc('t1', 'markdown', { dirty: true }),
      doc('t2', 'sheets', { active: true }),
      doc('t3', 'docs'),
      doc('d9', 'slides'), // a detached window's document: not in this strip
    ]
    expect(workDocumentsFrom(tabs, docs)).toEqual([
      { id: 't3', kind: 'docs', title: 'T t3', position: 'left', worker: true },
      { id: 't2', kind: 'sheets', title: 'T t2', position: 'right', worker: true },
      {
        id: 't1',
        kind: 'markdown',
        title: 'T t1',
        position: 'background',
        worker: true,
        dirty: true,
      },
    ])
    const single = workDocumentsFrom([tab('t5', 'slides', { active: true })], [doc('t5', 'slides')])
    expect(single[0]!.position).toBe('front')
  })
})

describe('ranges and readouts', () => {
  it('parses A1 ranges with sheet prefixes and expands them with a cap', () => {
    expect(parseA1Range('B2:A1')).toEqual({ startCol: 0, startRow: 1, endCol: 1, endRow: 2 })
    expect(parseA1Range("'My sheet'!$C$3")).toEqual({
      sheet: 'My sheet',
      startCol: 2,
      startRow: 3,
      endCol: 2,
      endRow: 3,
    })
    expect(parseA1Range('Budget!AA10:AB11')?.startCol).toBe(26)
    expect(parseA1Range('nope')).toBeNull()
    expect(rangeAddresses(parseA1Range('A1:B2')!)).toEqual({
      addresses: ['A1', 'B1', 'A2', 'B2'],
      truncated: false,
    })
    expect(rangeAddresses(parseA1Range('A1:Z100')!, 5)).toEqual({
      addresses: ['A1', 'B1', 'C1', 'D1', 'E1'],
      truncated: true,
    })
  })

  it('formats cells as rows, skipping empty rows and showing formulas', () => {
    const grid = formatCellGrid(parseA1Range('A1:B3')!, {
      A1: { value: 'Item' },
      B1: { value: 'Cost' },
      A3: { value: 'Bus' },
      B3: { value: 1200, formula: '=B2*2' },
    })
    expect(grid).toBe('columns: A | B\nrow 1: Item | Cost\nrow 3: Bus | 1200 (=B2*2)')
  })

  it('cuts a slides model to the words per slide', () => {
    const text = compactDeckReadout({
      slides: [
        { elements: [{ type: 'text', text: 'Title\nSub', x: 1 }, { type: 'picture' }] },
        { elements: [{ type: 'group', children: [{ type: 'table', text: 'a | b' }] }] },
        { elements: [] },
      ],
    })
    expect(text).toBe(
      '3 slides\nslide 1:\n  - text: Title / Sub\nslide 2:\n  - table: a | b\nslide 3:\n  (no text)',
    )
  })

  it('routes a read by kind and request', async () => {
    const calls: string[] = []
    const readers: DocumentReaders = {
      readWhole: async (t) => {
        calls.push(`whole ${t.id}`)
        return t.kind === 'sheets' ? { context: 'ctx' } : { text: 'x'.repeat(20_000) }
      },
      readBlocks: async (t, s, e) => {
        calls.push(`blocks ${t.id} ${s}-${e}`)
        return { text: 'blocks' }
      },
      readCells: async (t, addresses, sheet) => {
        calls.push(`cells ${t.id} ${addresses.join(',')} ${sheet ?? ''}`)
        return { cells: { A1: { value: 1 } } }
      },
    }
    const sheet = doc('s', 'sheets')
    const word = doc('w', 'docs')
    expect(await readWorkDocument(sheet, { id: 's' }, readers)).toEqual({ text: 'ctx' })
    const cells = await readWorkDocument(sheet, { id: 's', range: 'Budget!A1:A2' }, readers)
    expect(cells.text).toBe('cells Budget!A1:A2\ncolumns: A\nrow 1: 1')
    const whole = await readWorkDocument(word, { id: 'w' }, readers)
    expect(whole.truncated).toBe(true)
    expect(whole.text).toHaveLength(16_000)
    await readWorkDocument(word, { id: 'w', startBlock: 3 }, readers)
    await expect(readWorkDocument(sheet, { id: 's', range: 'bad' }, readers)).rejects.toThrow(
      'not an A1 range',
    )
    await expect(readWorkDocument(doc('p', 'pdf'), { id: 'p' }, readers)).rejects.toThrow()
    expect(calls).toEqual(['whole s', 'cells s A1,A2 Budget', 'whole w', 'blocks w 3-3'])
  })
})

function fakeTimers() {
  let pending: Array<{ fn: () => void; ms: number }> = []
  return {
    setTimer: (fn: () => void, ms: number) => {
      const entry = { fn, ms }
      pending.push(entry)
      return entry
    },
    clearTimer: (handle: unknown) => {
      pending = pending.filter((p) => p !== handle)
    },
    fire(ms: number) {
      const due = pending.filter((p) => p.ms === ms)
      pending = pending.filter((p) => p.ms !== ms)
      for (const p of due) p.fn()
    },
    get count() {
      return pending.length
    },
  }
}

function makeDispatcher() {
  const sent: Array<[number, string, unknown]> = []
  const alive = new Set([1, 2])
  const briefPending = new Set<number>()
  const gone = new Map<number, () => void>()
  const timers = fakeTimers()
  const holds: Array<[number, boolean]> = []
  let n = 0
  const dispatcher = new HostedRunDispatcher({
    hold: (wcId, on) => holds.push([wcId, on]),
    send: (wcId, channel, payload) => sent.push([wcId, channel, payload]),
    alive: (wcId) => alive.has(wcId),
    initialPromptPending: (wcId) => briefPending.has(wcId),
    watch: (wcId, onGone) => {
      if (!gone.has(wcId)) gone.set(wcId, onGone)
    },
    pickupMs: 100,
    runMs: 1000,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    newId: () => `r${++n}`,
  })
  return { dispatcher, sent, alive, briefPending, gone, timers, holds }
}

describe('HostedRunDispatcher', () => {
  it('holds a view hosted from the first request until its last one settles', async () => {
    const { dispatcher, holds } = makeDispatcher()
    const one = dispatcher.ask(1, 'one')
    const two = dispatcher.ask(1, 'two')
    expect(holds).toEqual([[1, true]])
    dispatcher.take(1)
    dispatcher.report(1, { requestId: 'r1', ok: true, changes: 1 })
    await one
    expect(holds).toEqual([[1, true]]) // "two" is still queued
    dispatcher.take(1)
    dispatcher.report(1, { requestId: 'r2', ok: true, changes: 1 })
    await two
    expect(holds).toEqual([
      [1, true],
      [1, false],
    ])
  })

  it('releases the hold when a queued request is stopped', async () => {
    const { dispatcher, holds } = makeDispatcher()
    const stop = new AbortController()
    const result = dispatcher.ask(2, 'edit', stop.signal)
    stop.abort()
    expect((await result).cancelled).toBe(true)
    expect(holds).toEqual([
      [2, true],
      [2, false],
    ])
  })

  it('offers, hands out once, and settles on the sender’s own report', async () => {
    const { dispatcher, sent } = makeDispatcher()
    const result = dispatcher.ask(1, 'add a row')
    expect(sent).toEqual([[1, HOSTED_RUN_CHANNELS.available, undefined]])
    expect(dispatcher.take(2)).toBeNull() // another view cannot take it
    expect(dispatcher.take(1)).toEqual({ requestId: 'r1', instruction: 'add a row' })
    expect(dispatcher.take(1)).toBeNull()
    dispatcher.report(2, { requestId: 'r1', ok: true, changes: 9 }) // wrong sender: ignored
    dispatcher.report(1, { requestId: 'nope', ok: true, changes: 9 }) // wrong id: ignored
    dispatcher.report(1, { requestId: 'r1', ok: true, changes: 2.7, summary: ' Added. ' })
    expect(await result).toEqual({ ok: true, changes: 2, summary: 'Added.' })
    expect(dispatcher.pending(1)).toBe(0)
  })

  it('cuts a reply for the chat model, and passes a direct run’s reply whole', async () => {
    const { dispatcher } = makeDispatcher()
    const long = 'x'.repeat(5_000)
    const asked = dispatcher.ask(1, 'summarize')
    const first = dispatcher.take(1)!
    dispatcher.report(1, { requestId: first.requestId, ok: true, changes: 0, summary: long })
    expect((await asked).summary).toHaveLength(2_000)

    const direct = dispatcher.ask(1, 'summarize', undefined, 'turn-1', { direct: true })
    const second = dispatcher.take(1)!
    dispatcher.report(1, { requestId: second.requestId, ok: true, changes: 0, summary: long })
    expect((await direct).summary).toHaveLength(5_000)
    expect(dispatcher.pending(1)).toBe(0)
  })

  it('tells the editor a run is direct, and passes its hand-back on', async () => {
    const { dispatcher } = makeDispatcher()
    const direct = dispatcher.ask(1, 'compare with the notes', undefined, 'turn-1', {
      direct: true,
    })
    const taken = dispatcher.take(1)!
    expect(taken.direct).toBe(true)
    // no conversation named: none passed on
    expect(taken.thread).toBeUndefined()
    dispatcher.report(1, {
      requestId: taken.requestId,
      ok: false,
      changes: 0,
      handBack: true,
      error: 'needs the notes tab',
    })
    expect(await direct).toEqual({
      ok: false,
      changes: 0,
      error: 'needs the notes tab',
      handBack: true,
    })
  })

  it('names the conversation of a direct run to the editor, and only of a direct one', async () => {
    const { dispatcher } = makeDispatcher()
    const direct = dispatcher.ask(1, 'tidy the dates', undefined, 'turn-1', {
      direct: true,
      thread: 'kb-ask-7',
    })
    const taken = dispatcher.take(1)!
    expect(taken).toMatchObject({ direct: true, thread: 'kb-ask-7' })
    dispatcher.report(1, { requestId: taken.requestId, ok: true, changes: 0 })
    await direct
    const asked = dispatcher.ask(1, 'add a row', undefined, 'turn-2', { thread: 'kb-ask-7' })
    const second = dispatcher.take(1)!
    expect(second.thread).toBeUndefined()
    dispatcher.report(1, { requestId: second.requestId, ok: true, changes: 0 })
    await asked
  })

  it('passes a direct run’s live progress to its chat, and drops stale or foreign events', async () => {
    const { dispatcher } = makeDispatcher()
    const seen: WorkProgress[] = []
    const direct = dispatcher.ask(1, 'tidy', undefined, 'turn-1', {
      direct: true,
      onProgress: (p) => seen.push(p),
    })
    const taken = dispatcher.take(1)!
    dispatcher.progress(1, { requestId: taken.requestId, kind: 'delta', text: 'Tidying' })
    dispatcher.progress(2, { requestId: taken.requestId, kind: 'delta', text: 'other view' })
    dispatcher.progress(1, { requestId: 'nope', kind: 'delta', text: 'other request' })
    dispatcher.progress(1, { requestId: taken.requestId, kind: 'toolStart', name: 'read_range' })
    dispatcher.progress(1, { requestId: taken.requestId, kind: 'bogus' })
    dispatcher.report(1, { requestId: taken.requestId, ok: true, changes: 0, summary: 'Done' })
    await direct
    // the run ended: a late event goes nowhere
    dispatcher.progress(1, { requestId: taken.requestId, kind: 'delta', text: 'late' })
    expect(seen).toEqual([
      { kind: 'delta', text: 'Tidying' },
      { kind: 'toolStart', name: 'read_range' },
    ])
  })

  it('streams nothing for a run the chat model asked for', async () => {
    const { dispatcher } = makeDispatcher()
    const seen: WorkProgress[] = []
    const asked = dispatcher.ask(1, 'add a row', undefined, 'turn-1', {
      onProgress: (p) => seen.push(p),
    })
    const taken = dispatcher.take(1)!
    dispatcher.progress(1, { requestId: taken.requestId, kind: 'delta', text: 'x' })
    dispatcher.report(1, { requestId: taken.requestId, ok: true, changes: 0 })
    await asked
    expect(seen).toEqual([])
  })

  it('checks every progress field', () => {
    expect(parseHostedRunProgress({ requestId: 'r', kind: 'phase', phase: 'tool' })).toEqual({
      requestId: 'r',
      progress: { kind: 'phase', phase: 'tool' },
    })
    expect(parseHostedRunProgress({ requestId: 'r', kind: 'phase', phase: 'dance' })).toBeNull()
    expect(parseHostedRunProgress({ requestId: 'r', kind: 'toolEnd', name: '' })).toBeNull()
    expect(parseHostedRunProgress({ kind: 'delta', text: 'x' })).toBeNull()
    expect(
      parseHostedRunProgress({ requestId: 'r', kind: 'delta', text: 'x'.repeat(50) }, 10),
    ).toEqual({ requestId: 'r', progress: { kind: 'delta', text: 'x'.repeat(10) } })
  })

  it('ignores a hand-back from a run the chat model asked for, or one that changed the document', async () => {
    const { dispatcher } = makeDispatcher()
    const asked = dispatcher.ask(1, 'add a row')
    const first = dispatcher.take(1)!
    expect(first.direct).toBeUndefined()
    dispatcher.report(1, { requestId: first.requestId, ok: false, changes: 0, handBack: true })
    expect((await asked).handBack).toBeUndefined()

    const direct = dispatcher.ask(1, 'add a row', undefined, 'turn-2', { direct: true })
    const second = dispatcher.take(1)!
    dispatcher.report(1, { requestId: second.requestId, ok: false, changes: 2, handBack: true })
    expect((await direct).handBack).toBeUndefined()
  })

  it('runs one at a time per view and concurrently across views', async () => {
    const { dispatcher, sent } = makeDispatcher()
    const a1 = dispatcher.ask(1, 'one')
    const a2 = dispatcher.ask(1, 'two')
    const b = dispatcher.ask(2, 'other')
    expect(dispatcher.take(1)?.instruction).toBe('one')
    expect(dispatcher.take(2)?.instruction).toBe('other')
    expect(dispatcher.take(1)).toBeNull() // "two" waits for "one"
    sent.length = 0
    dispatcher.report(1, { requestId: 'r1', ok: true, changes: 1 })
    expect(sent).toEqual([[1, HOSTED_RUN_CHANNELS.available, undefined]])
    expect(dispatcher.take(1)?.instruction).toBe('two')
    dispatcher.report(1, { requestId: 'r2', ok: false, changes: 0 })
    dispatcher.report(2, { requestId: 'r3', ok: true, changes: 0 })
    expect((await a1).ok).toBe(true)
    expect(await a2).toEqual({ ok: false, changes: 0, error: 'the run failed' })
    expect((await b).ok).toBe(true)
  })

  it('holds the request until the view’s Home brief is taken', () => {
    const { dispatcher, briefPending } = makeDispatcher()
    briefPending.add(1)
    void dispatcher.ask(1, 'edit')
    expect(dispatcher.take(1)).toBeNull()
    briefPending.delete(1)
    expect(dispatcher.take(1)?.instruction).toBe('edit')
  })

  it('times out an untaken and a running request, cancelling the running one in the editor', async () => {
    const { dispatcher, sent, timers } = makeDispatcher()
    const untaken = dispatcher.ask(1, 'x')
    timers.fire(100)
    expect((await untaken).error).toContain('did not respond in time')
    expect(dispatcher.pending(1)).toBe(0)

    const running = dispatcher.ask(1, 'y')
    dispatcher.take(1)
    timers.fire(100) // the pickup timer was replaced by the run timer
    expect(dispatcher.pending(1)).toBe(1)
    timers.fire(1000)
    expect(await running).toEqual({ ok: false, timedOut: true, error: 'timed out' })
    expect(sent.at(-1)).toEqual([1, HOSTED_RUN_CHANNELS.cancel, 'r2'])
    dispatcher.report(1, { requestId: 'r2', ok: true, changes: 1 }) // too late: ignored
    expect(timers.count).toBe(0)
  })

  it('an abort gives up queued and running requests', async () => {
    const { dispatcher, sent } = makeDispatcher()
    const controller = new AbortController()
    const run = dispatcher.ask(1, 'a', controller.signal)
    const queued = dispatcher.ask(1, 'b', controller.signal)
    dispatcher.take(1)
    controller.abort()
    expect(await run).toMatchObject({ ok: false, cancelled: true })
    expect(await queued).toMatchObject({ ok: false, cancelled: true })
    expect(sent).toContainEqual([1, HOSTED_RUN_CHANNELS.cancel, 'r1'])
    expect(dispatcher.pending(1)).toBe(0)
    const late = new AbortController()
    late.abort()
    expect(await dispatcher.ask(1, 'c', late.signal)).toMatchObject({ cancelled: true })
  })

  it('names the chat turn of a view’s running request', () => {
    const { dispatcher } = makeDispatcher()
    void dispatcher.ask(1, 'a', undefined, 'answer-1')
    void dispatcher.ask(2, 'b')
    expect(dispatcher.turnFor(1)).toBeUndefined() // queued, not running
    dispatcher.take(1)
    dispatcher.take(2)
    expect(dispatcher.turnFor(1)).toBe('answer-1')
    expect(dispatcher.turnFor(2)).toBeUndefined()
    dispatcher.report(1, { requestId: 'r1', ok: true, changes: 0 })
    expect(dispatcher.turnFor(1)).toBeUndefined()
  })

  it('settles everything when the view closes, and refuses a dead view', async () => {
    const { dispatcher, gone, alive } = makeDispatcher()
    const a = dispatcher.ask(1, 'a')
    const b = dispatcher.ask(1, 'b')
    dispatcher.take(1)
    gone.get(1)!()
    expect(await a).toEqual({ ok: false, error: 'the document was closed' })
    expect(await b).toEqual({ ok: false, error: 'the document was closed' })
    alive.delete(2)
    expect((await dispatcher.ask(2, 'x')).error).toContain('no longer open')
  })
})

describe('createDocumentWork', () => {
  function makeWork() {
    const asked: Array<[number, string]> = []
    const work = createDocumentWork({
      tabs: () => [
        tab('t3', 'docs', { split: 'left', active: true }),
        tab('t4', 'sheets', { split: 'right' }),
        tab('t6', 'markdown'),
        tab('t7', 'slides', { dormant: true }),
        tab('t8', 'pdf'),
        tab('t9', 'html'),
      ],
      openDocuments: async () => [
        doc('t3', 'docs', { active: true }),
        doc('t4', 'sheets'),
        doc('t6', 'markdown'),
        doc('t7', 'slides'),
        doc('t8', 'pdf'),
        doc('t9', 'html'),
      ],
      webContentsId: (id) => ({ t3: 13, t4: 14, t6: 16, t8: 18, t9: 19 })[id],
      readers: { readWhole: async (t) => ({ text: `read ${t.id}` }) },
      dispatcher: {
        ask: async (wcId, instruction) => {
          asked.push([wcId, instruction])
          return { ok: true, changes: 1 }
        },
      },
    })
    return { work, asked }
  }

  it('lists, reads and asks only tabs open in this window', async () => {
    const { work, asked } = makeWork()
    expect((await work.list()).map((d) => `${d.position}:${d.id}`)).toEqual([
      'left:t3',
      'right:t4',
      'background:t6',
      'background:t7',
      'background:t8',
      'background:t9',
    ])
    expect(await work.read({ id: 't6' })).toEqual({ text: 'read t6' })
    expect(await work.read({ id: 't9' })).toEqual({ text: 'read t9' })
    await expect(work.read({ id: 't8' })).rejects.toThrow('ask its AI')
    await expect(work.read({ id: 'x' })).rejects.toThrow('not open in this window')

    const results = await work.ask([
      { id: 't3', instruction: ' add contacts ' },
      { id: 't4', instruction: 'add insurance' },
      { id: 't6', instruction: 'edit md' },
    ])
    expect(asked).toEqual([
      [13, 'add contacts'],
      [14, 'add insurance'],
      [16, 'edit md'],
    ])
    expect(results.map((r) => r.ok)).toEqual([true, true, true])
  })

  it('hands PDF, Markdown and web page tasks to their editors like the others', async () => {
    const { work, asked } = makeWork()
    expect((await work.list()).filter((d) => d.worker).map((d) => d.kind)).toEqual([
      'docs',
      'sheets',
      'markdown',
      'slides',
      'pdf',
      'html',
    ])
    const results = await work.ask([
      { id: 't8', instruction: 'summarize the contract' },
      { id: 't9', instruction: 'add a contact section' },
    ])
    expect(asked).toEqual([
      [18, 'summarize the contract'],
      [19, 'add a contact section'],
    ])
    expect(results.map((r) => r.ok)).toEqual([true, true])
  })

  it('preserves long creation briefs and keeps the direct message limit', async () => {
    const { work, asked } = makeWork()
    const instruction = '가'.repeat(20000)
    await work.ask([{ id: 't3', instruction }], undefined, undefined, { creation: true })
    await work.ask([{ id: 't3', instruction }], undefined, undefined, {
      creation: true,
      direct: true,
    })
    expect(asked.map(([, text]) => text.length)).toEqual([20000, 8000])
  })
  it('reports settled tasks without leaking content or treating errors as edits', async () => {
    const { work } = makeWork()
    const events: unknown[] = []
    await work.ask(
      [
        { id: 't3', instruction: 'draft' },
        { id: 't7', instruction: 'slide' },
      ],
      undefined,
      undefined,
      { onProgress: (event) => events.push(event) },
    )
    expect(events).toHaveLength(2)
    expect(events).toContainEqual({ kind: 'settled', id: 't3', changed: true })
    expect(events).toContainEqual({ kind: 'settled', id: 't7', changed: false })
  })

  it('refuses unknown ids, duplicates, empty instructions, sleeping tabs and bad shapes', async () => {
    const { work, asked } = makeWork()
    const results = await work.ask([
      { id: 'zz', instruction: 'x' },
      { id: 't3', instruction: '  ' },
      { id: 't7', instruction: 'x' },
    ])
    expect(results.map((r) => r.error)).toEqual([
      'that document is not open in this window',
      'the instruction is empty',
      'the document could not be opened in the background',
    ])
    const dup = await work.ask([
      { id: 't4', instruction: 'a' },
      { id: 't4', instruction: 'b' },
    ])
    expect(dup.map((r) => r.ok)).toEqual([true, false])
    expect(asked).toHaveLength(1)
    await expect(work.ask('nope')).rejects.toThrow()
    await expect(work.ask([1, 2, 3, 4])).rejects.toThrow()
  })
})

describe('createDocumentWork: tabs that are not loaded yet', () => {
  const makeLazyWork = (whenLoaded: (wcId: number, signal?: AbortSignal) => Promise<void>) => {
    const events: string[] = []
    const work = createDocumentWork({
      tabs: () => [tab('t2', 'docs', { active: true }), tab('t5', 'sheets', { dormant: true })],
      openDocuments: async () => [doc('t2', 'docs', { active: true }), doc('t5', 'sheets')],
      webContentsId: (id) => {
        events.push(`wake ${id}`)
        return { t2: 12, t5: 15 }[id]
      },
      whenLoaded: async (t, wcId, signal) => {
        events.push(`load ${t.id}`)
        await whenLoaded(wcId, signal)
        events.push(`loaded ${t.id}`)
      },
      readers: {
        readWhole: async (t) => {
          events.push(`read ${t.id}`)
          return { text: 'cells' }
        },
      },
      dispatcher: {
        ask: async (wcId, instruction) => {
          events.push(`ask ${wcId} ${instruction}`)
          return { ok: true, changes: 1 }
        },
      },
    })
    return { work, events }
  }

  it('wakes the tab and waits for its editor before handing it the work', async () => {
    let finishLoad!: () => void
    const { work, events } = makeLazyWork(
      () => new Promise<void>((resolve) => (finishLoad = resolve)),
    )
    const pending = work.ask([{ id: 't5', instruction: 'add totals' }])
    await vi.waitFor(() => expect(events).toEqual(['wake t5', 'load t5']))
    finishLoad()
    expect(await pending).toEqual([{ id: 't5', ok: true, changes: 1 }])
    expect(events).toEqual(['wake t5', 'load t5', 'loaded t5', 'ask 15 add totals'])
  })

  it('reads a woken tab only once it is loaded', async () => {
    const { work, events } = makeLazyWork(async () => {})
    expect(await work.read({ id: 't5' })).toEqual({ text: 'cells' })
    expect(events).toEqual(['wake t5', 'load t5', 'loaded t5', 'read t5'])
  })

  it('reports an editor that never loads and does not dispatch', async () => {
    const { work, events } = makeLazyWork(async () => {
      throw new Error('the spreadsheet did not become ready within 20000ms')
    })
    const [result] = await work.ask([{ id: 't5', instruction: 'add totals' }])
    expect(result).toEqual({
      id: 't5',
      ok: false,
      error:
        'the document did not finish loading (the spreadsheet did not become ready within ' +
        '20000ms); show its tab and try again',
    })
    expect(events.some((e) => e.startsWith('ask'))).toBe(false)
    await expect(work.read({ id: 't5' })).rejects.toThrow('did not finish loading')
  })

  it('a stop while the tab loads cancels without dispatching', async () => {
    const controller = new AbortController()
    const { work, events } = makeLazyWork(
      (_wcId, signal) =>
        new Promise<void>((_resolve, reject) =>
          signal?.addEventListener('abort', () => reject(new Error('stopped'))),
        ),
    )
    const pending = work.ask([{ id: 't5', instruction: 'x' }], controller.signal)
    await vi.waitFor(() => expect(events).toContain('load t5'))
    controller.abort()
    expect(await pending).toEqual([
      { id: 't5', ok: false, cancelled: true, error: 'stopped before it started' },
    ])
    expect(events.some((e) => e.startsWith('ask'))).toBe(false)
  })
})

describe('channel names', () => {
  it('the editor preload bridge uses the shell’s channel names', async () => {
    const { HOSTED_RUN_BRIDGE_CHANNELS } =
      await import('../../../packages/ui/src/hosted-run-bridge')
    const { AI_SET_HOSTED_CHANNEL } = await import('../src/shared/chat-column-api')
    expect(HOSTED_RUN_BRIDGE_CHANNELS).toEqual({
      ...HOSTED_RUN_CHANNELS,
      setHosted: AI_SET_HOSTED_CHANNEL,
    })
  })
})

describe('InitialPromptStore.has', () => {
  it('is true for a waiting, unexpired brief only', async () => {
    const { InitialPromptStore } = await import('../src/main/initial-prompts')
    let now = 0
    const store = new InitialPromptStore(() => now, 100)
    expect(store.has(1)).toBe(false)
    store.set(1, 'brief')
    expect(store.has(1)).toBe(true)
    now = 101
    expect(store.has(1)).toBe(false)
    now = 0
    store.take(1)
    expect(store.has(1)).toBe(false)
  })
})

describe('createDocumentWork with Onyou AI', () => {
  it('carries the turn to each run and reports one document short of credits', async () => {
    const turns: Array<string | undefined> = []
    const work = createDocumentWork({
      tabs: () => [tab('t3', 'docs', { active: true }), tab('t4', 'sheets')],
      openDocuments: async () => [doc('t3', 'docs', { active: true }), doc('t4', 'sheets')],
      webContentsId: (id) => ({ t3: 13, t4: 14 })[id],
      readers: { readWhole: async () => ({ text: '' }) },
      dispatcher: {
        ask: async (wcId, _instruction, _signal, turnId) => {
          turns.push(turnId)
          return wcId === 13 ? { ok: true, changes: 1 } : { ok: false, error: 'the run failed' }
        },
      },
      failureReason: (wcId) =>
        wcId === 14 ? 'not enough Onyou AI credits for this document' : undefined,
    })
    const results = await work.ask(
      [
        { id: 't3', instruction: 'a' },
        { id: 't4', instruction: 'b' },
      ],
      undefined,
      'answer-1',
    )
    expect(turns).toEqual(['answer-1', 'answer-1'])
    expect(results).toEqual([
      { id: 't3', ok: true, changes: 1 },
      { id: 't4', ok: false, error: 'not enough Onyou AI credits for this document' },
    ])
  })
})
