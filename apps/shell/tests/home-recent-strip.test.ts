/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lang } from '@genoffice/i18n'
import type { RecentEntry } from '../src/shared/home-api'
import {
  HOME_RECENT_MAX,
  HomeRecentStrip,
  type HomeRecentStripProps,
} from '../src/renderer/src/HomeRecentStrip'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function entry(i: number): RecentEntry {
  return {
    path: `/docs/folder${i}/Report ${i}.docx`,
    name: `Report ${i}.docx`,
    ext: 'docx',
    mtimeMs: 1_000 * i,
    sizeBytes: 100,
    starred: false,
  }
}

function mount(overrides: Partial<HomeRecentStripProps> = {}) {
  const props: HomeRecentStripProps = {
    entries: [entry(1)],
    onOpenPath: vi.fn(),
    removeLabel: 'Remove from list',
    onRemove: vi.fn(),
    onSeeAll: vi.fn(),
    formatTime: (ms) => `${ms / 1000}m ago`,
    locationOf: (p) => p.split('/').slice(-2, -1)[0] ?? '',
    lang: 'en' as Lang,
    ...overrides,
  }
  act(() => root.render(createElement(HomeRecentStrip, props)))
  return props
}

const rows = () => host.querySelectorAll<HTMLButtonElement>('[data-testid="home-recent-row"]')
const seeAll = () => host.querySelector<HTMLButtonElement>('[data-testid="home-recent-see-all"]')!

describe('HomeRecentStrip', () => {
  it('removes only the chosen recent without opening it', () => {
    const props = mount({ entries: [entry(1), entry(2)] })
    const button = host.querySelector<HTMLButtonElement>('.home-recent-remove')!
    expect(button.getAttribute('aria-label')).toContain(entry(1).name)
    act(() => button.click())
    expect(props.onRemove).toHaveBeenCalledExactlyOnceWith(entry(1).path)
    expect(props.onOpenPath).not.toHaveBeenCalled()
  })

  it.each(['Delete', 'Backspace'])('removes the focused recent with plain %s only', (key) => {
    const props = mount({ entries: [entry(1), entry(2)] })
    const row = rows()[1]
    row.focus()
    for (const flags of [
      { repeat: true },
      { isComposing: true },
      { metaKey: true },
      { altKey: true },
      { ctrlKey: true },
      { shiftKey: true },
    ]) {
      row.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...flags }))
    }
    expect(props.onRemove).not.toHaveBeenCalled()
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    row.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(props.onRemove).toHaveBeenCalledExactlyOnceWith(entry(2).path)
    expect(props.onOpenPath).not.toHaveBeenCalled()
  })

  it('renders nothing when there are no entries', () => {
    mount({ entries: [] })
    expect(host.innerHTML).toBe('')
  })

  it('caps the list at HOME_RECENT_MAX rows', () => {
    expect(HOME_RECENT_MAX).toBe(3)
    mount({ entries: [1, 2, 3, 4, 5].map(entry) })
    expect(host.querySelector('[data-testid="home-recent-strip"]')).not.toBeNull()
    expect(rows()).toHaveLength(3)
    expect(rows()[0].textContent).toContain('Report 1.docx')
    expect(rows()[0].textContent).toContain('folder1')
    expect(rows()[0].textContent).toContain('1m ago')
  })

  it('shows English labels', () => {
    mount({ lang: 'en' })
    expect(host.querySelector('.home-recent-title')!.textContent).toBe('Recent')
    expect(seeAll().textContent).toBe('See all →')
  })

  it('shows Korean labels', () => {
    mount({ lang: 'ko' })
    expect(host.querySelector('.home-recent-title')!.textContent).toBe('최근 문서')
    expect(seeAll().textContent).toBe('전체 보기 →')
  })

  it('uses the current language for the heading and the list action', () => {
    mount({ lang: 'ja' })
    expect(host.querySelector('.home-recent-title')!.textContent).toBe('最近使用')
    expect(seeAll().textContent).toBe('すべて表示 →')
  })

  it('points the list action in the reading direction', () => {
    mount({ lang: 'he' })
    expect(seeAll().textContent).toMatch(/←$/)
  })

  it('opens the clicked entry and runs See all', () => {
    const props = mount({ entries: [1, 2].map(entry) })
    act(() => rows()[1].click())
    expect(props.onOpenPath).toHaveBeenCalledWith('/docs/folder2/Report 2.docx')
    act(() => seeAll().click())
    expect(props.onSeeAll).toHaveBeenCalledTimes(1)
  })
})
