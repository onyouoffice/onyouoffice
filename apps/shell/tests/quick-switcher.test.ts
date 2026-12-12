/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  QUICK_SWITCHER_EMPTY_RECENTS,
  QUICK_SWITCHER_SEARCH_DELAY,
  QuickSwitcher,
  filterQuickSwitcherItems,
  isQuickSwitcherShortcut,
  parentFolder,
  quickSwitcherStrings,
  stepIndex,
} from '../src/renderer/src/QuickSwitcher'
import type { QuickActionItem, QuickSwitcherProps } from '../src/renderer/src/QuickSwitcher'
import type { RecentEntry } from '../src/shared/home-api'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function recent(path: string, extra: Partial<RecentEntry> = {}): RecentEntry {
  const name = path.split(/[\\/]/).pop()!
  return {
    path,
    name,
    ext: name.split('.').pop()!.toLowerCase(),
    mtimeMs: 1_700_000_000_000,
    sizeBytes: 1024,
    starred: false,
    ...extra,
  }
}

const RECENTS = [
  recent('/Users/emma/Work/Budget 2026.xlsx'),
  recent('/Users/emma/Work/Quarterly report.docx'),
  recent('/Users/emma/Talks/Roadmap.pptx'),
  recent('/Users/emma/Notes/report-notes.md'),
  recent('/Volumes/Gone/Old report.docx', { missing: true }),
]

function action(id: string, label: string, hint?: string): QuickActionItem {
  return { id, label, hint, onRun: vi.fn() }
}

const ACTIONS = [
  action('new-docx', 'New Document'),
  action('new-xlsx', 'New Spreadsheet'),
  action('settings', 'Settings', 'Preferences'),
]

describe('parentFolder', () => {
  it('returns the containing folder for POSIX and Windows paths', () => {
    expect(parentFolder('/Users/emma/a.docx')).toBe('/Users/emma')
    expect(parentFolder('C:\\Docs\\a.docx')).toBe('C:\\Docs')
    expect(parentFolder('/a.docx')).toBe('/')
    expect(parentFolder('a.docx')).toBe('')
  })
})

describe('filterQuickSwitcherItems', () => {
  it('lists recent files then every action for an empty query, skipping missing files', () => {
    const items = filterQuickSwitcherItems('  ', RECENTS, ACTIONS)
    expect(items.filter((i) => i.kind === 'file')).toHaveLength(4)
    expect(items.filter((i) => i.kind === 'action')).toHaveLength(3)
    expect(items[0]!.kind).toBe('file')
    expect(items.at(-1)!.kind).toBe('action')
    expect(items.some((i) => i.kind === 'file' && i.path.includes('Gone'))).toBe(false)
  })

  it('caps recents when the query is empty', () => {
    const many = Array.from({ length: 20 }, (_, i) => recent(`/w/file${i}.docx`))
    const files = filterQuickSwitcherItems('', many, []).filter((i) => i.kind === 'file')
    expect(files).toHaveLength(QUICK_SWITCHER_EMPTY_RECENTS)
  })

  it('matches every token case-insensitively and ranks prefix over substring', () => {
    const items = filterQuickSwitcherItems('REPORT', RECENTS, ACTIONS)
    const names = items.flatMap((i) => (i.kind === 'file' ? [i.name] : []))
    expect(names).toEqual(['report-notes.md', 'Quarterly report.docx'])
    expect(filterQuickSwitcherItems('quarterly report', RECENTS, []).length).toBe(1)
    expect(filterQuickSwitcherItems('quarterly budget', RECENTS, []).length).toBe(0)
  })

  it('lets the parent folder satisfy a token', () => {
    const items = filterQuickSwitcherItems('talks', RECENTS, [])
    expect(items.map((i) => (i.kind === 'file' ? i.name : ''))).toEqual(['Roadmap.pptx'])
    expect(items[0]!.kind === 'file' && items[0]!.folder).toBe('/Users/emma/Talks')
  })

  it('filters actions by label and hint', () => {
    const labels = (q: string) =>
      filterQuickSwitcherItems(q, [], ACTIONS).map((i) => (i.kind === 'action' ? i.action.id : ''))
    expect(labels('new')).toEqual(['new-docx', 'new-xlsx'])
    expect(labels('pref')).toEqual(['settings'])
    expect(labels('zzz')).toEqual([])
  })

  it('appends workspace hits after recents and drops duplicates', () => {
    const items = filterQuickSwitcherItems('report', RECENTS, ACTIONS, [
      {
        path: '/Users/emma/Work/Quarterly report.docx',
        name: 'Quarterly report.docx',
        ext: 'docx',
      },
      {
        path: '/srv/Annual report.pdf',
        name: 'Annual report.pdf',
        ext: 'pdf',
        snippet: 'net revenue',
      },
      { path: '/srv/Annual report.pdf', name: 'Annual report.pdf', ext: 'pdf' },
    ])
    const files = items.filter((i) => i.kind === 'file')
    expect(files.map((f) => f.kind === 'file' && f.source)).toEqual(['recent', 'recent', 'search'])
    const hit = files[2]!
    expect(hit.kind === 'file' && hit.snippet).toBe('net revenue')
  })

  it('ignores workspace hits while the query is empty', () => {
    const items = filterQuickSwitcherItems(
      '',
      [],
      [],
      [{ path: '/x.pdf', name: 'x.pdf', ext: 'pdf' }],
    )
    expect(items).toEqual([])
  })
})

describe('helpers', () => {
  it('stepIndex wraps in both directions', () => {
    expect(stepIndex(0, -1, 3)).toBe(2)
    expect(stepIndex(2, 1, 3)).toBe(0)
    expect(stepIndex(1, 1, 3)).toBe(2)
    expect(stepIndex(0, 1, 0)).toBe(0)
  })

  it('recognises Cmd+K and Ctrl+K only', () => {
    expect(isQuickSwitcherShortcut({ key: 'k', metaKey: true })).toBe(true)
    expect(isQuickSwitcherShortcut({ key: 'K', ctrlKey: true })).toBe(true)
    expect(isQuickSwitcherShortcut({ key: 'k' })).toBe(false)
    expect(isQuickSwitcherShortcut({ key: 'k', metaKey: true, shiftKey: true })).toBe(false)
    expect(isQuickSwitcherShortcut({ key: 'j', metaKey: true })).toBe(false)
  })

  it('localizes Korean and falls back to English', () => {
    expect(quickSwitcherStrings('ko').placeholder).toBe('파일과 명령 검색…')
    expect(quickSwitcherStrings('ja').placeholder).toBe(quickSwitcherStrings('en').placeholder)
  })
})

describe('QuickSwitcher component', () => {
  let host: HTMLDivElement
  let root: Root
  let opener: HTMLButtonElement

  beforeEach(() => {
    opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    opener.remove()
    vi.useRealTimers()
  })

  function mount(over: Partial<QuickSwitcherProps> = {}) {
    const props: QuickSwitcherProps = {
      open: true,
      onClose: vi.fn(),
      recentEntries: RECENTS,
      onOpenPath: vi.fn(),
      quickActions: ACTIONS,
      lang: 'en',
      ...over,
    }
    act(() => root.render(createElement(QuickSwitcher, props)))
    return props
  }

  const modal = () => document.querySelector<HTMLElement>('[data-testid="quick-switcher-modal"]')
  const input = () =>
    document.querySelector<HTMLInputElement>('[data-testid="quick-switcher-input"]')!
  const rows = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  const activeRow = () =>
    document.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')

  function type(value: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      setter.call(input(), value)
      input().dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  function press(key: string) {
    act(() => {
      input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }

  it('renders nothing when closed', () => {
    mount({ open: false })
    expect(modal()).toBeNull()
  })

  it('opens as a modal dialog with the input focused', () => {
    mount()
    expect(modal()!.getAttribute('role')).toBe('dialog')
    expect(modal()!.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(input())
    expect(rows()).toHaveLength(7)
    expect(activeRow()!.textContent).toContain('Budget 2026.xlsx')
    expect(activeRow()!.textContent).toContain('/Users/emma/Work')
  })

  it('shows Korean section labels', () => {
    mount({ lang: 'ko' })
    expect(modal()!.textContent).toContain('최근 항목')
    expect(input().placeholder).toBe('파일과 명령 검색…')
  })

  it('moves the selection with the arrow keys, wrapping', () => {
    mount()
    press('ArrowDown')
    expect(activeRow()!.textContent).toContain('Quarterly report.docx')
    press('ArrowUp')
    press('ArrowUp')
    expect(activeRow()!.textContent).toContain('Settings')
  })

  it('opens the selected file on Enter and closes', () => {
    const p = mount()
    press('ArrowDown')
    press('Enter')
    expect(p.onClose).toHaveBeenCalledTimes(1)
    expect(p.onOpenPath).toHaveBeenCalledWith('/Users/emma/Work/Quarterly report.docx')
  })

  it('runs a quick action on Enter', () => {
    const p = mount()
    type('spreadsheet')
    expect(rows()).toHaveLength(1)
    press('Enter')
    expect(ACTIONS[1]!.onRun).toHaveBeenCalledTimes(1)
    expect(p.onClose).toHaveBeenCalled()
  })

  it('closes on Escape and on a backdrop click, not on a card click', () => {
    const p = mount()
    press('Escape')
    expect(p.onClose).toHaveBeenCalledTimes(1)
    act(() => {
      modal()!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    })
    expect(p.onClose).toHaveBeenCalledTimes(1)
    act(() => {
      modal()!.parentElement!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    })
    expect(p.onClose).toHaveBeenCalledTimes(2)
  })

  it('runs a row on click', () => {
    const p = mount()
    act(() => rows()[2]!.click())
    expect(p.onOpenPath).toHaveBeenCalledWith('/Users/emma/Talks/Roadmap.pptx')
  })

  it('shows an empty state', () => {
    mount()
    type('qqqqqq')
    expect(rows()).toHaveLength(0)
    expect(document.querySelector('[data-testid="quick-switcher-empty"]')!.textContent).toBe(
      'No matches',
    )
  })

  it('debounces the workspace search and keeps only the latest answer', async () => {
    vi.useFakeTimers()
    const onSearchFiles = vi.fn(async (q: string) => [
      { path: `/srv/${q} plan.pdf`, name: `${q} plan.pdf`, ext: 'pdf' },
    ])
    mount({ onSearchFiles })
    type('ro')
    type('roadmap')
    expect(onSearchFiles).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(QUICK_SWITCHER_SEARCH_DELAY - 1)
    })
    expect(onSearchFiles).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(onSearchFiles).toHaveBeenCalledTimes(1)
    expect(onSearchFiles).toHaveBeenCalledWith('roadmap')
    const names = rows().map((r) => r.textContent)
    expect(names[0]).toContain('Roadmap.pptx')
    expect(names[1]).toContain('roadmap plan.pdf')
    expect(modal()!.textContent).toContain('In your workspace')
  })

  it('survives a failing search', async () => {
    vi.useFakeTimers()
    const onSearchFiles = vi.fn(async () => {
      throw new Error('index offline')
    })
    mount({ onSearchFiles })
    type('budget')
    await act(async () => {
      vi.advanceTimersByTime(QUICK_SWITCHER_SEARCH_DELAY)
    })
    expect(rows().map((r) => r.textContent)).toHaveLength(1)
  })

  it('gives focus back to the opener on close', () => {
    mount()
    act(() =>
      root.render(
        createElement(QuickSwitcher, {
          open: false,
          onClose: vi.fn(),
          recentEntries: RECENTS,
          onOpenPath: vi.fn(),
          quickActions: ACTIONS,
          lang: 'en',
        }),
      ),
    )
    expect(document.activeElement).toBe(opener)
  })
})
