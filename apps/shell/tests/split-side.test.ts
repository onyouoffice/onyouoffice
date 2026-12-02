import { describe, expect, it } from 'vitest'

import { parseSideOpenRequest } from '../src/shared/split-side'
import { sidePickerModel } from '../src/renderer/src/split-picker-items'
import { rangeSelection, sideBySideState } from '../src/renderer/src/home-selection'
import type { RecentEntry } from '../src/shared/home-api'
import type { TabSummary } from '../src/shared/tabs-api'

describe('parseSideOpenRequest (tabs:open-beside payload)', () => {
  it('accepts each well-formed request', () => {
    expect(parseSideOpenRequest({ type: 'tab', id: 't3' })).toEqual({ type: 'tab', id: 't3' })
    expect(parseSideOpenRequest({ type: 'new', kind: 'pdf' })).toEqual({ type: 'new', kind: 'pdf' })
    expect(parseSideOpenRequest({ type: 'path', path: ' /tmp/a.docx ' })).toEqual({
      type: 'path',
      path: '/tmp/a.docx',
    })
    expect(parseSideOpenRequest({ type: 'dialog' })).toEqual({ type: 'dialog' })
    expect(parseSideOpenRequest({ type: 'pair', paths: ['/a.docx', '/b.xlsx'] })).toEqual({
      type: 'pair',
      paths: ['/a.docx', '/b.xlsx'],
    })
  })

  it('rejects malformed payloads', () => {
    for (const raw of [
      null,
      'tab',
      {},
      { type: 'tab' },
      { type: 'tab', id: '' },
      { type: 'tab', id: 'x'.repeat(65) },
      { type: 'new', kind: 'exe' },
      { type: 'path', path: '' },
      { type: 'path', path: 42 },
      { type: 'path', path: '/' + 'a'.repeat(4096) },
      { type: 'pair', paths: ['/a.docx'] },
      { type: 'pair', paths: ['/a.docx', '/b.docx', '/c.docx'] },
      { type: 'pair', paths: ['/a.docx', '/a.docx'] },
      { type: 'pair', paths: ['/a.docx', null] },
      { type: 'open-anything', path: '/a.docx' },
    ]) {
      expect(parseSideOpenRequest(raw)).toBeNull()
    }
  })
})

const tab = (id: string, kind: TabSummary['kind'], filePath?: string): TabSummary => ({
  id,
  kind,
  title: id,
  closable: id !== 'home',
  active: false,
  ...(filePath ? { filePath } : {}),
})

const recent = (path: string, missing = false): RecentEntry => ({
  path,
  name: path.slice(1),
  ext: path.slice(path.lastIndexOf('.') + 1),
  mtimeMs: 0,
  sizeBytes: 0,
  starred: false,
  ...(missing ? { missing: true } : {}),
})

describe('sidePickerModel (empty side picker)', () => {
  const tabs = [
    tab('home', 'home'),
    tab('t1', 'docs', '/report.docx'),
    tab('t2', 'sheets', '/budget.xlsx'),
    tab('t3', 'help'),
    tab('t4', 'markdown'),
  ]

  it('lists the other open documents, never the left tab, Home or the manual', () => {
    expect(sidePickerModel(tabs, 't1', []).openTabs.map((t) => t.id)).toEqual(['t2', 't4'])
  })

  it('lists recents that are on disk and not already open, newest first, capped', () => {
    const recents = [
      recent('/budget.xlsx'),
      recent('/gone.docx', true),
      recent('/a.md'),
      recent('/b.pptx'),
      recent('/c.pdf'),
      recent('/report.docx'),
    ]
    expect(sidePickerModel(tabs, 't1', recents, 2).recents.map((r) => r.path)).toEqual([
      '/a.md',
      '/b.pptx',
    ])
  })
})

describe('Home selection helpers', () => {
  const order = ['/a', '/b', '/c', '/d']

  it('Shift-click selects the range from the anchor, in either direction, keeping the rest', () => {
    expect([...rangeSelection(order, '/b', '/d', new Set())].sort()).toEqual(['/b', '/c', '/d'])
    expect([...rangeSelection(order, '/d', '/b', new Set(['/a']))].sort()).toEqual([
      '/a',
      '/b',
      '/c',
      '/d',
    ])
  })

  it('Shift-click without a usable anchor adds just the row', () => {
    expect([...rangeSelection(order, null, '/c', new Set())]).toEqual(['/c'])
    expect([...rangeSelection(order, '/gone', '/c', new Set())]).toEqual(['/c'])
    expect([...rangeSelection(order, '/a', '/gone', new Set(['/b']))]).toEqual(['/b'])
  })

  it('Open side by side needs exactly two files that are on disk', () => {
    const entries = [{ path: '/a' }, { path: '/b' }, { path: '/c', missing: true }]
    expect(sideBySideState(['/a'], entries)).toEqual({ kind: 'hidden' })
    expect(sideBySideState(['/a', '/b'], entries)).toEqual({ kind: 'ready', paths: ['/a', '/b'] })
    expect(sideBySideState(['/a', '/c'], entries)).toEqual({ kind: 'hidden' })
    expect(sideBySideState(['/a', '/b', '/c'], entries)).toEqual({ kind: 'tooMany' })
  })
})
