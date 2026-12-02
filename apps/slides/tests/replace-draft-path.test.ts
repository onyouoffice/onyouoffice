import { describe, expect, it } from 'vitest'

import { replaceDraftPath } from '../src/main/replace-draft-path'

const named = (path: string, undoDepth = 0) => ({ path, undoDepth })

describe('replaceDraftPath', () => {
  it('reuses the path an untitled deck was just named to while it is unedited', () => {
    const old = { path: '/d/Weekly.pptx', undoStack: [], firstNamed: named('/d/Weekly.pptx') }
    expect(replaceDraftPath(old, false)).toBe('/d/Weekly.pptx')
  })

  it('keeps the upstream new-draft behaviour for a deck the reader opened', () => {
    expect(replaceDraftPath({ path: '/d/Report.pptx', undoStack: [] }, false)).toBeUndefined()
    expect(replaceDraftPath(undefined, false)).toBeUndefined()
  })

  it('stops reusing once the named deck is edited', () => {
    const old = { path: '/d/W.pptx', undoStack: [{}], firstNamed: named('/d/W.pptx', 0) }
    expect(replaceDraftPath(old, false)).toBeUndefined()
    const dirty = { path: '/d/W.pptx', undoStack: [], firstNamed: named('/d/W.pptx') }
    expect(replaceDraftPath(dirty, true)).toBeUndefined()
  })

  it('does not follow a mark left on a different path', () => {
    const old = { path: '/d/Other.pptx', undoStack: [], firstNamed: named('/d/W.pptx') }
    expect(replaceDraftPath(old, false)).toBeUndefined()
  })
})
