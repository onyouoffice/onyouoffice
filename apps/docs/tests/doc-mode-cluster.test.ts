import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { LocaleProvider, setModuleLang } from '../src/renderer/i18n/locale'
import { Ribbon, docModeOf } from '../src/renderer/components/Ribbon'
import { computeFormatState } from '../src/renderer/components/ribbon-format-state'
import { ribbonProps } from './helpers/ribbon-props'
import { runMenuCommand, type CommandHost } from '../src/renderer/commands/menu-commands'
import type { ActionCommandId } from '../src/shared/commands'

Object.assign(window, { desktop: { onLanguageChanged: () => () => undefined } })
setModuleLang('en')

describe('docModeOf', () => {
  it('maps read mode and track changes onto the Word mode names', () => {
    expect(docModeOf(false, false)).toBe('editing')
    expect(docModeOf(false, true)).toBe('reviewing')
    // Viewing wins: read mode hides the recorder state
    expect(docModeOf(true, true)).toBe('viewing')
    expect(docModeOf(true, false)).toBe('viewing')
  })
})

describe('top-right mode cluster', () => {
  function mount(extra: Record<string, unknown>) {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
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
    const props = { ...ribbonProps(editor, computeFormatState(editor)), ...extra }
    act(() =>
      root.render(
        createElement(LocaleProvider, {
          initial: 'en',
          children: createElement(Ribbon, props as never),
        }),
      ),
    )
    return {
      host,
      cleanup: () => {
        act(() => root.unmount())
        host.remove()
        editor.destroy()
      },
    }
  }

  it('toggles the comments panel and switches modes through the dropdown', () => {
    const onToggleComments = vi.fn()
    const onTrackChanges = vi.fn()
    const onReadMode = vi.fn()
    const { host, cleanup } = mount({ onToggleComments, onTrackChanges, onReadMode })

    const cluster = host.querySelector('.ribbon-mode-cluster')!
    expect(cluster).toBeTruthy()
    const btns = [...cluster.querySelectorAll<HTMLButtonElement>('.ribbon-mode-btn')]
    const commentsBtn = btns[0]
    const modeBtn = btns[btns.length - 1]
    act(() => commentsBtn.click())
    expect(onToggleComments).toHaveBeenCalledOnce()

    expect(modeBtn.textContent).toContain('Editing')
    act(() => modeBtn.click())
    const items = [...host.querySelectorAll<HTMLButtonElement>('.mode-menu button')]
    expect(items.map((b) => b.textContent)).toEqual(['✓Editing', 'Reviewing', 'Viewing'])
    act(() => items[1].click())
    expect(onTrackChanges).toHaveBeenCalledWith(true)
    act(() => modeBtn.click())
    act(() => [...host.querySelectorAll<HTMLButtonElement>('.mode-menu button')][2].click())
    expect(onReadMode).toHaveBeenCalledWith(true)
    cleanup()
  })

  it('ends the tab row with the ribbon chevron, which runs View › Ribbon', () => {
    const onCommand = vi.fn()
    const { host, cleanup } = mount({ onCommand })
    const row = host.querySelector('.ribbon-tabs')!
    // the right end is the row's last child and holds the chevron last
    const end = row.lastElementChild as HTMLElement
    expect(end.classList.contains('ribbon-tabs-end')).toBe(true)
    const chevron = end.lastElementChild as HTMLButtonElement
    expect(chevron.classList.contains('ribbon-toggle-btn')).toBe(true)
    // after the Show Comments / Editing cluster, not among the tabs
    expect(
      row.querySelector('.ribbon-mode-cluster')!.compareDocumentPosition(chevron) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(chevron.getAttribute('aria-expanded')).toBe('true')
    expect(chevron.getAttribute('aria-label')).toBe('Collapse the Ribbon')
    act(() => chevron.click())
    expect(onCommand).toHaveBeenCalledWith('view-ribbon')
    cleanup()
  })

  it('keeps comments, the mode switch and the chevron in one non-shrinking end group', () => {
    const { host, cleanup } = mount({ trackChanges: true })
    const end = host.querySelector('.ribbon-tabs > .ribbon-tabs-end')!
    expect([...end.children].map((el) => el.className.split(' ')[0])).toEqual([
      'ribbon-mode-cluster',
      'qa-btn',
    ])
    expect(end.lastElementChild!.classList.contains('ribbon-toggle-btn')).toBe(true)
    // the tabs are outside the end group, so they are what overflows
    expect(end.querySelector('.ribbon-tab')).toBeNull()
    // icon-only at narrow widths keeps the mode name as accessible name and tooltip
    const modeBtn = end.querySelector<HTMLButtonElement>('.ribbon-doc-mode-btn')!
    expect(modeBtn.getAttribute('aria-label')).toBe('Reviewing')
    expect(modeBtn.dataset.tip).toBe('Reviewing')
    expect(modeBtn.querySelector('.ribbon-mode-icon svg')).toBeTruthy()
    cleanup()
  })

  it('the stylesheet keeps the end group from shrinking and puts Exit Read Mode in the top strip', () => {
    const css = readFileSync(resolve(__dirname, '../src/renderer/styles.css'), 'utf8')
    const rule = (sel: string) => css.match(new RegExp(`\\n${sel} \\{([^}]*)\\}`))?.[1] ?? ''
    expect(rule('\\.ribbon-tabs-end')).toMatch(/flex: none/)
    // tabs keep whole labels; the ones that do not fit go into the More menu
    expect(rule('\\.ribbon-tabs-list > \\.ribbon-tab')).toMatch(/flex: none/)
    expect(css).not.toMatch(/\.ribbon-tab[^{]*\{[^}]*text-overflow: ellipsis/)
    expect(rule('\\.read-exit-bar')).toMatch(/top: 0/)
    const app = readFileSync(resolve(__dirname, '../src/renderer/App.tsx'), 'utf8')
    expect(app).toMatch(/className=\{`read-exit-bar[^]*?<button className="read-exit"/)
  })

  it('shows Viewing and leaves read mode when Editing is picked', () => {
    const onReadMode = vi.fn()
    const onTrackChanges = vi.fn()
    const { host, cleanup } = mount({ readMode: true, onReadMode, onTrackChanges })
    const modeBtn = [...host.querySelectorAll<HTMLButtonElement>('.ribbon-mode-btn')].at(-1)!
    expect(modeBtn.textContent).toContain('Viewing')
    act(() => modeBtn.click())
    act(() => [...host.querySelectorAll<HTMLButtonElement>('.mode-menu button')][0].click())
    expect(onReadMode).toHaveBeenCalledWith(false)
    expect(onTrackChanges).not.toHaveBeenCalled()
    cleanup()
  })

  it('the Print Layout button leaves read mode instead of toggling it', () => {
    const setMode = vi.fn()
    const setReadMode = vi.fn()
    const commandHost = new Proxy(
      {
        hasDoc: true,
        editor: null,
        view: { mode: 'print', readMode: true, setMode, setReadMode },
      },
      { get: (target, key) => (key in target ? target[key as keyof typeof target] : () => {}) },
    ) as unknown as CommandHost
    const onCommand = (id: ActionCommandId, payload?: string) =>
      runMenuCommand(commandHost, id, payload)
    const { host, cleanup } = mount({ onCommand })
    act(() =>
      [...host.querySelectorAll<HTMLButtonElement>('.ribbon-tab')]
        .find((b) => b.textContent === 'View')!
        .click(),
    )
    const printBtn = [...host.querySelectorAll<HTMLButtonElement>('.rb-big')].find((b) =>
      b.textContent!.includes('Print Layout'),
    )!
    act(() => printBtn.click())
    expect(setMode).toHaveBeenCalledWith('print')
    expect(setReadMode).toHaveBeenCalledWith(false)
    cleanup()
  })

  it('disables Editing under forced track changes', () => {
    const { host, cleanup } = mount({ trackChanges: true, trackChangesForced: true })
    const modeBtn = [...host.querySelectorAll<HTMLButtonElement>('.ribbon-mode-btn')].at(-1)!
    expect(modeBtn.textContent).toContain('Reviewing')
    act(() => modeBtn.click())
    const items = [...host.querySelectorAll<HTMLButtonElement>('.mode-menu button')]
    expect(items[0].disabled).toBe(true)
    cleanup()
  })
})
