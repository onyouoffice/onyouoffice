import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { LocaleProvider, setModuleLang } from '../src/renderer/i18n/locale'
import { Ribbon } from '../src/renderer/components/Ribbon'
import { fitTabs } from '../src/renderer/components/ribbon-tab-overflow'
import { computeFormatState } from '../src/renderer/components/ribbon-format-state'
import { ribbonProps } from './helpers/ribbon-props'

Object.assign(window, { desktop: { onLanguageChanged: () => () => undefined } })
setModuleLang('en')

describe('fitTabs', () => {
  const widths = [50, 60, 70, 80, 90]

  it('keeps every tab when they all fit, without a More button', () => {
    expect(fitTabs({ widths, available: 350, active: 0, moreWidth: 30 })).toEqual({
      visible: [0, 1, 2, 3, 4],
      hidden: [],
    })
  })

  it('counts the gaps between tabs', () => {
    const fit = fitTabs({ widths, available: 350, active: 0, moreWidth: 30, gap: 2 })
    expect(fit.hidden.length).toBeGreaterThan(0)
  })

  it('shows the leading whole tabs that fit next to the More button', () => {
    // 50 + 60 + 70 = 180 fits in 200 - 20; adding 80 does not
    expect(fitTabs({ widths, available: 200, active: 1, moreWidth: 20 })).toEqual({
      visible: [0, 1, 2],
      hidden: [3, 4],
    })
  })

  it('keeps the active tab visible by dropping the last non-active visible tab', () => {
    // active 4 (90) needs room: drop 2, then 1 → [0, 4] = 140 fits in 180
    expect(fitTabs({ widths, available: 200, active: 4, moreWidth: 20 })).toEqual({
      visible: [0, 4],
      hidden: [1, 2, 3],
    })
  })

  it('shows the active tab even when nothing else fits', () => {
    expect(fitTabs({ widths, available: 60, active: 3, moreWidth: 20 })).toEqual({
      visible: [3],
      hidden: [0, 1, 2, 4],
    })
  })

  it('treats a missing active tab as no constraint', () => {
    expect(fitTabs({ widths, available: 200, active: -1, moreWidth: 20 }).visible).toEqual([
      0, 1, 2,
    ])
  })
})

describe('ribbon tab overflow menu', () => {
  afterEach(() => vi.unstubAllGlobals())

  function mount(listWidth: number) {
    let observerCallback: (() => void) | null = null
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          observerCallback = cb
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    // jsdom has no layout: every tab is 80px wide and the list is listWidth
    const offset = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-tab-slot-more') ? 30 : this.dataset.tabSlot ? 80 : 0
      })
    const client = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.classList.contains('ribbon-tabs-list') ? listWidth : 0
      })
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: editorExtensions,
      content: {
        type: 'doc',
        content: [{ type: 'docParagraph', content: [{ type: 'text', text: 'hello' }] }],
      },
    })
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const props = ribbonProps(editor, computeFormatState(editor))
    act(() =>
      root.render(
        createElement(LocaleProvider, {
          initial: 'en',
          children: createElement(Ribbon, props as never),
        }),
      ),
    )
    act(() => observerCallback?.())
    return {
      host,
      cleanup: () => {
        act(() => root.unmount())
        host.remove()
        editor.destroy()
        offset.mockRestore()
        client.mockRestore()
      },
    }
  }

  const visibleTabs = (host: HTMLElement) =>
    [...host.querySelectorAll<HTMLButtonElement>('.ribbon-tabs-list > .ribbon-tab')]
      .filter((b) => !b.classList.contains('ribbon-tab-overflowed'))
      .map((b) => b.textContent)

  it('shows no More button when every tab fits', () => {
    const { host, cleanup } = mount(5000)
    expect(host.querySelector('.ribbon-tabs-list > .ribbon-tab.ribbon-tab-overflowed')).toBeNull()
    // the More button stays in the DOM for measuring, but out of sight and focus
    const wrap = host.querySelector('.ribbon-tab-more-wrap')!
    expect(wrap.classList.contains('ribbon-tab-overflowed')).toBe(true)
    expect(wrap.querySelector('button')!.tabIndex).toBe(-1)
    cleanup()
  })

  it('moves the tabs that do not fit into the More menu and activates the picked one', () => {
    // 4 tabs of 80 fit in 360 - 30 (More)
    const { host, cleanup } = mount(360)
    expect(visibleTabs(host)).toEqual(['Home', 'Insert', 'Draw', 'Design'])
    const more = host.querySelector<HTMLButtonElement>('.ribbon-tab-more')!
    expect(more.getAttribute('aria-label')).toBe('More tabs')
    expect(more.getAttribute('aria-haspopup')).toBe('menu')
    expect(more.closest('.ribbon-tab-overflowed')).toBeNull()
    // whole labels only: no ellipsis anywhere in the row
    expect(host.querySelector('.ribbon-tabs-list .ribbon-tab')!.textContent).toBe('Home')

    act(() => more.click())
    const menu = host.querySelector<HTMLElement>('.ribbon-tab-more-menu')!
    expect(menu.getAttribute('role')).toBe('menu')
    const items = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
    const hidden = [...host.querySelectorAll('.ribbon-tabs-list > .ribbon-tab-overflowed')].map(
      (b) => b.textContent,
    )
    expect(items.map((b) => b.textContent)).toEqual(hidden)
    expect(hidden).toContain('View')
    expect(document.activeElement).toBe(items[0])

    act(() => items.find((b) => b.textContent === 'View')!.click())
    expect(host.querySelector('.ribbon-tab-more-menu')).toBeNull()
    const view = [
      ...host.querySelectorAll<HTMLButtonElement>('.ribbon-tabs-list > .ribbon-tab'),
    ].find((b) => b.textContent === 'View')!
    expect(view.classList.contains('active')).toBe(true)
    // the active tab stays visible, replacing the last non-active visible tab
    expect(view.classList.contains('ribbon-tab-overflowed')).toBe(false)
    expect(visibleTabs(host)).toEqual(['Home', 'Insert', 'Draw', 'View'])
    cleanup()
  })
})
