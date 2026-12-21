import { describe, expect, it, vi } from 'vitest'
import { performance } from 'node:perf_hooks'
import {
  addElement,
  addPicture,
  createBlankPptx,
  openPptx,
  patchSlideXml,
  replacePictureBytes,
  type PictureElement,
  type TextElement,
} from '@genoffice/pptx-engine'
import type { Session } from '../src/main/session-state'
import {
  beginHistoryBatch,
  carryHistoryForReplacement,
  endHistoryBatch,
  invalidateSlideVersion,
  pushHistory,
  registerAiSnapshot,
  restoreAiSnapshot,
  restoreSnapshot,
  settleStaleHistoryBatch,
  takeSnapshot,
} from '../src/main/session-state'

vi.mock('electron', () => ({
  BrowserWindow: { getFocusedWindow: () => null },
}))
vi.mock('../src/main/fonts', () => ({
  createSystemFontMetrics: () => ({}),
}))

function sessionWith(value: string): Session {
  return {
    path: '',
    fitWidthPx: 1280,
    undoStack: [],
    redoStack: [],
    opened: {
      deck: {
        slides: [{ path: 'ppt/slides/slide1.xml', elements: [], value }],
        size: { cx: 1, cy: 1 },
      },
      archive: { entries: new Map([['deck', new Uint8Array([value.length])]]) },
    },
  } as unknown as Session
}

function valueOf(session: Session): string {
  return (session.opened.deck.slides[0] as unknown as { value: string }).value
}

function setValue(session: Session, value: string): void {
  const slide = session.opened.deck.slides[0]!
  invalidateSlideVersion(slide)
  ;(slide as unknown as { value: string }).value = value
}

describe('Slides main-process history batching', () => {
  it('collapses several edits into one pre-run snapshot', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'first')
    pushHistory(session)
    setValue(session, 'second')
    endHistoryBatch(session)

    expect(session.undoStack).toHaveLength(1)
    restoreSnapshot(session, session.undoStack[0]!)
    expect(valueOf(session)).toBe('before')
  })

  it('supports nested tool batching inside an AI-run batch', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'after')
    endHistoryBatch(session)
    expect(session.historyBatch?.depth).toBe(1)
    endHistoryBatch(session)
    expect(session.undoStack).toHaveLength(1)
  })

  it('does not create a history step when every edit is rolled back', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    pushHistory(session)
    session.undoStack.pop()
    endHistoryBatch(session)
    expect(session.undoStack).toHaveLength(0)
  })

  it('restores the deck size on undo', () => {
    const session = sessionWith('before')
    pushHistory(session)
    session.opened.deck.size = { cx: 2, cy: 3 }
    setValue(session, 'after')

    restoreSnapshot(session, session.undoStack.pop()!)
    expect(session.opened.deck.size).toEqual({ cx: 1, cy: 1 })
    expect(valueOf(session)).toBe('before')
  })

  it('keeps the old deck snapshot when replacing the full deck', () => {
    const previous = sessionWith('old deck')
    const replacement = sessionWith('new deck')
    carryHistoryForReplacement(previous, replacement)

    expect(replacement.undoStack).toHaveLength(1)
    restoreSnapshot(replacement, replacement.undoStack.pop()!)
    expect(valueOf(replacement)).toBe('old deck')
  })

  it('returns the pre-run snapshot from the outermost batch end with edits', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'after')
    expect(endHistoryBatch(session)).toBeNull()
    const before = endHistoryBatch(session)
    expect(before).not.toBeNull()
    expect((before!.slides[0] as unknown as { value: string }).value).toBe('before')

    const emptyRun = sessionWith('untouched')
    beginHistoryBatch(emptyRun)
    expect(endHistoryBatch(emptyRun)).toBeNull()
  })

  it('rolls back to a registered AI snapshot and makes the rollback undoable', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'ai edited')
    const id = registerAiSnapshot(session, endHistoryBatch(session)!)

    setValue(session, 'user edited on top')
    expect(restoreAiSnapshot(session, id)).toBe(true)
    expect(valueOf(session)).toBe('before')

    restoreSnapshot(session, session.undoStack.pop()!) // ⌘Z returns to the pre-rollback state
    expect(valueOf(session)).toBe('user edited on top')

    // the point outlives the roll-back: once that is undone, the same roll-back can be taken again
    expect(restoreAiSnapshot(session, id)).toBe(true)
    expect(valueOf(session)).toBe('before')
  })

  it('keeps registered snapshots isolated from later in-place deck mutations', () => {
    const session = sessionWith('before')
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'ai edited')
    const id = registerAiSnapshot(session, endHistoryBatch(session)!)

    restoreSnapshot(session, session.undoStack.pop()!)
    setValue(session, 'mutated after undo')
    expect(restoreAiSnapshot(session, id)).toBe(true)
    expect(valueOf(session)).toBe('before')
  })

  it('undo restores the archive-only dirty flag with the deck', () => {
    const session = sessionWith('before')
    pushHistory(session)
    setValue(session, 'notes edited')
    session.metaDirty = true

    session.redoStack.push(takeSnapshot(session))
    restoreSnapshot(session, session.undoStack.pop()!)
    expect(session.metaDirty).toBe(false)

    restoreSnapshot(session, session.redoStack.pop()!)
    expect(session.metaDirty).toBe(true)
  })

  it('undo → edit → redo replays the state that was undone, not a mutated copy', () => {
    const session = sessionWith('before')
    pushHistory(session)
    setValue(session, 'edited')

    // ⌘Z
    session.redoStack.push(takeSnapshot(session))
    restoreSnapshot(session, session.undoStack.pop()!)
    expect(valueOf(session)).toBe('before')

    // typing after the undo must not rewrite the redo snapshot in place
    setValue(session, 'typed after undo')
    restoreSnapshot(session, session.redoStack.pop()!)
    expect(valueOf(session)).toBe('edited')
  })

  it('a batch left open by a crashed tool path is collapsed so undo still works', () => {
    const session = sessionWith('before')
    // run begins a batch, a tool nests another, then the tool path dies without ending either
    beginHistoryBatch(session)
    pushHistory(session)
    setValue(session, 'ai edited')
    beginHistoryBatch(session)
    expect(session.historyBatch).toBeDefined()

    settleStaleHistoryBatch(session)
    expect(session.historyBatch).toBeUndefined()
    expect(session.undoStack.length).toBe(1)

    restoreSnapshot(session, session.undoStack.pop()!)
    expect(valueOf(session)).toBe('before')
  })

  it('undo and redo restore resource bytes and relationships pruned by picture replacement', async () => {
    const png = new Uint8Array(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XwV2AAAAAElFTkSuQmCC',
        'base64',
      ),
    )
    const gif = new Uint8Array(
      Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    )
    const opened = await openPptx(await createBlankPptx())
    const slide = opened.deck.slides[0]!
    const picture = addPicture(opened, slide, {
      bytes: png,
      ext: 'png',
      offset: { x: 0, y: 0, cx: 914400, cy: 914400 },
    })!
    const session: Session = {
      path: '',
      opened,
      fitWidthPx: 1280,
      undoStack: [],
      redoStack: [],
    }
    const oldMedia = picture.mediaRef
    const slash = slide.path.lastIndexOf('/')
    const relsPath = `${slide.path.slice(0, slash)}/_rels/${slide.path.slice(slash + 1)}.rels`
    const oldRels = opened.archive.readText(relsPath)!

    // The IPC mutation path snapshots first, then replacement prunes the old
    // relationship/media as soon as the element points at the new bytes.
    pushHistory(session)
    invalidateSlideVersion(slide)
    expect(replacePictureBytes(opened, slide, picture.id, gif, 'gif')).toBe(true)
    const newMedia = picture.mediaRef
    const newRels = opened.archive.readText(relsPath)!
    expect(opened.archive.entries.has(oldMedia)).toBe(false)
    expect(opened.archive.readBytes(newMedia)).toEqual(gif)

    // Production undo stores the cleaned state for redo, then restores the
    // pre-mutation snapshot.
    session.redoStack.push(takeSnapshot(session))
    restoreSnapshot(session, session.undoStack.pop()!)
    expect(session.opened.archive.readBytes(oldMedia)).toEqual(png)
    expect(session.opened.archive.entries.has(newMedia)).toBe(false)
    expect(session.opened.archive.readText(relsPath)).toBe(oldRels)
    expect(
      (
        session.opened.deck.slides[0]!.elements.find(
          (element) => element.type === 'picture',
        ) as PictureElement
      ).mediaRef,
    ).toBe(oldMedia)

    // Production redo snapshots the restored state and reapplies the cleaned
    // archive/model snapshot.
    session.undoStack.push(takeSnapshot(session))
    restoreSnapshot(session, session.redoStack.pop()!)
    expect(session.opened.archive.entries.has(oldMedia)).toBe(false)
    expect(session.opened.archive.readBytes(newMedia)).toEqual(gif)
    expect(session.opened.archive.readText(relsPath)).toBe(newRels)
    expect(
      (
        session.opened.deck.slides[0]!.elements.find(
          (element) => element.type === 'picture',
        ) as PictureElement
      ).mediaRef,
    ).toBe(newMedia)
  })
})

async function largeSession(): Promise<Session> {
  const opened = await openPptx(await createBlankPptx())
  const sample = opened.deck.slides[0]!
  for (let i = 0; i < 30; i++) {
    addElement(sample, {
      kind: 'textbox',
      offset: { x: i * 91440, y: 0, cx: 914400, cy: 914400 },
      paragraphs: [
        { runs: [{ text: 'Quarterly planning', bold: true }, { text: ' and milestones' }] },
        { runs: [{ text: 'Review the next delivery date and the open items.' }] },
      ],
    })
  }
  const xml = Buffer.from(patchSlideXml(sample))
  opened.deck.slides = Array.from({ length: 50 }, (_, i) => {
    const path = `ppt/slides/slide${i + 1}.xml`
    opened.archive.entries.set(path, xml)
    return { ...structuredClone(sample), path }
  })
  return { opened, path: '', fitWidthPx: 1280, undoStack: [], redoStack: [] }
}

function updateRun(session: Session, index: number, text: string): void {
  const slide = session.opened.deck.slides[index]!
  invalidateSlideVersion(slide)
  const element = slide.elements[0] as TextElement
  element.text!.paragraphs[0]!.runs[0]!.text = text
}

describe('shared slide versions', () => {
  it('clones one of 50 slides on a single-slide edit and on each history jump', async () => {
    const session = await largeSession()
    const live = session.opened.deck.slides.slice()
    const before = takeSnapshot(session)
    const clone = vi.spyOn(globalThis, 'structuredClone')
    try {
      updateRun(session, 23, 'Edited text')
      const after = takeSnapshot(session)
      expect(clone).toHaveBeenCalledTimes(1)
      expect(clone).toHaveBeenLastCalledWith(live[23])
      expect(after.slides[23]).not.toBe(before.slides[23])
      for (const index of live.keys()) {
        if (index !== 23) expect(after.slides[index]).toBe(before.slides[index])
      }
      expect(Object.isFrozen(before.slides[23]!.elements[0])).toBe(true)

      clone.mockClear()
      restoreSnapshot(session, before)
      expect(clone).toHaveBeenCalledTimes(1)
      expect(session.opened.deck.slides[0]).toBe(live[0])
      expect(session.opened.deck.slides[23]).not.toBe(before.slides[23])
      updateRun(session, 23, 'Typed after undo')
      expect(
        (before.slides[23]!.elements[0] as TextElement).text!.paragraphs[0]!.runs[0]!.text,
      ).toBe('Quarterly planning')

      clone.mockClear()
      restoreSnapshot(session, after)
      expect(clone).toHaveBeenCalledTimes(1)
      updateRun(session, 23, 'Typed after redo')
      expect(
        (after.slides[23]!.elements[0] as TextElement).text!.paragraphs[0]!.runs[0]!.text,
      ).toBe('Edited text')
      expect((live[0]!.elements[0] as TextElement).text!.paragraphs[0]!.runs[0]!.text).toBe(
        'Quarterly planning',
      )
    } finally {
      clone.mockRestore()
    }
  })

  it('notices XML identity changes made by serialization between edits', async () => {
    const opened = await openPptx(await createBlankPptx())
    const slide = opened.deck.slides[0]!
    const el = addElement(slide, {
      kind: 'textbox',
      offset: { x: 0, y: 0, cx: 914400, cy: 914400 },
      paragraphs: [{ runs: [{ text: 'Title' }] }],
    })!
    el.anchor.originalXml = el.anchor.originalXml.replace(/<a16:creationId\b[^>]*\/>/, '')
    el.dirtyTransform = true
    const session: Session = { opened, path: '', fitWidthPx: 1280, undoStack: [], redoStack: [] }
    const before = takeSnapshot(session)
    patchSlideXml(slide)
    expect(el.anchor.originalXml).not.toBe(before.slides[0]!.elements[0]!.anchor.originalXml)
    const after = takeSnapshot(session)
    expect(after.slides[0]!.elements[0]!.anchor.originalXml).toBe(el.anchor.originalXml)
  })

  it('measures warm snapshot capture on 50 slides with 30 text boxes each', async () => {
    const session = await largeSession()
    const { opened } = session
    const baseline = () => ({
      slides: structuredClone(opened.deck.slides),
      entries: new Map(opened.archive.entries),
      size: { ...opened.deck.size },
      metaDirty: !!session.metaDirty,
    })
    takeSnapshot(session)
    baseline()
    const before: number[] = []
    const after: number[] = []
    for (let i = 0; i < 30; i++) {
      updateRun(session, i % 50, `Edit ${i}`)
      let start = performance.now()
      baseline()
      before.push(performance.now() - start)
      start = performance.now()
      takeSnapshot(session)
      after.push(performance.now() - start)
    }
    const median = (times: number[]) => {
      times.sort((a, b) => a - b)
      return (times[14]! + times[15]!) / 2
    }
    const oldMs = median(before)
    const newMs = median(after)
    process.stdout.write(
      `50-slide snapshot median (30 samples): ${oldMs.toFixed(3)} ms full clone, ` +
        `${newMs.toFixed(3)} ms shared (${(oldMs / newMs).toFixed(1)}x)\n`,
    )
    expect(newMs).toBeLessThan(oldMs)
  })
})
