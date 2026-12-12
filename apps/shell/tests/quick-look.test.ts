/**
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  QUICK_LOOK_PREVIEW_MAX,
  QuickLookModal,
  formatFileSize,
  formatModified,
  quickLookKind,
  quickLookStrings,
  shouldTriggerQuickLook,
} from '../src/renderer/src/QuickLookModal'
import type { QuickLookEntry, QuickLookModalProps } from '../src/renderer/src/QuickLookModal'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  document.body.innerHTML = ''
})

describe('shouldTriggerQuickLook', () => {
  const on = (target: EventTarget | null, extra: Record<string, unknown> = {}) =>
    shouldTriggerQuickLook({ key: ' ', target, ...extra })

  it('fires on a bare Space over ordinary content', () => {
    const row = document.createElement('div')
    row.tabIndex = 0
    document.body.append(row)
    expect(on(row)).toBe(true)
    expect(on(document.body)).toBe(true)
    expect(on(null)).toBe(true)
  })

  it('ignores other keys and any modifier', () => {
    const row = document.createElement('div')
    document.body.append(row)
    expect(shouldTriggerQuickLook({ key: 'Enter', target: row })).toBe(false)
    for (const mod of ['metaKey', 'ctrlKey', 'altKey', 'shiftKey']) {
      expect(on(row, { [mod]: true })).toBe(false)
    }
  })

  it('ignores form controls, links and editable text, including their children', () => {
    for (const tag of ['input', 'textarea', 'select', 'button', 'a']) {
      const el = document.createElement(tag)
      if (tag === 'a') el.setAttribute('href', '#')
      document.body.append(el)
      expect(on(el)).toBe(false)
    }
    const button = document.createElement('button')
    const icon = document.createElement('span')
    button.append(icon)
    document.body.append(button)
    expect(on(icon)).toBe(false)

    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    const inner = document.createElement('p')
    editable.append(inner)
    document.body.append(editable)
    expect(on(editable)).toBe(false)
    expect(on(inner)).toBe(false)

    const notEditable = document.createElement('div')
    notEditable.setAttribute('contenteditable', 'false')
    document.body.append(notEditable)
    expect(on(notEditable)).toBe(true)
  })

  it('stays quiet while any dialog is open', () => {
    const row = document.createElement('div')
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(row, dialog)
    expect(on(row)).toBe(false)
  })
})

describe('formatting', () => {
  it('formats sizes', () => {
    expect(formatFileSize(undefined)).toBe('')
    expect(formatFileSize(-1)).toBe('')
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(1024)).toBe('1 KB')
    expect(formatFileSize(1536)).toBe('1.5 KB')
    expect(formatFileSize(12 * 1024 * 1024)).toBe('12 MB')
    expect(formatFileSize(1.25 * 1024 ** 3)).toBe('1.3 GB')
  })

  it('formats the modified date or nothing', () => {
    expect(formatModified(undefined, 'en')).toBe('')
    expect(formatModified(0, 'en')).toBe('')
    expect(formatModified(Date.UTC(2026, 3, 9, 12), 'en')).toMatch(/2026/)
  })

  it('names the file kind', () => {
    expect(quickLookKind('xlsx', 'en')).toBe('Spreadsheet · XLSX')
    expect(quickLookKind('DOCX', 'ko')).toBe('문서 · DOCX')
    expect(quickLookKind('pdf', 'en')).toBe('PDF')
    expect(quickLookKind('zip', 'en')).toBe('ZIP')
    expect(quickLookKind('', 'en')).toBe('?')
  })

  it('localizes Korean and falls back to English', () => {
    expect(quickLookStrings('ko').open).toBe('편집기에서 열기')
    expect(quickLookStrings('fr').open).toBe('Open in editor')
  })
})

describe('QuickLookModal', () => {
  let host: HTMLDivElement
  let root: Root
  let opener: HTMLButtonElement

  const ENTRY: QuickLookEntry = {
    path: '/Users/emma/Notes/plan.md',
    name: 'plan.md',
    ext: 'md',
    mtimeMs: Date.UTC(2026, 10, 2, 9, 30),
    size: 2048,
  }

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
  })

  async function mount(over: Partial<QuickLookModalProps> = {}) {
    const props: QuickLookModalProps = {
      entry: ENTRY,
      onClose: vi.fn(),
      onOpenInEditor: vi.fn(),
      lang: 'en',
      ...over,
    }
    await act(async () => root.render(createElement(QuickLookModal, props)))
    return props
  }

  const modal = () => document.querySelector<HTMLElement>('[data-testid="quick-look-modal"]')
  const preview = () => document.querySelector<HTMLElement>('[data-testid="quick-look-preview"]')!
  function press(key: string, target: EventTarget = document.activeElement ?? document.body) {
    act(() => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }

  it('renders nothing without an entry', async () => {
    await mount({ entry: null })
    expect(modal()).toBeNull()
  })

  it('shows the file facts in an accessible modal and takes focus', async () => {
    await mount()
    const m = modal()!
    expect(m.getAttribute('role')).toBe('dialog')
    expect(m.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(m)
    expect(m.textContent).toContain('plan.md')
    expect(m.textContent).toContain('2 KB')
    expect(m.textContent).toContain('/Users/emma/Notes')
    expect(document.querySelector('[data-testid="quick-look-kind"]')!.textContent).toBe(
      'Markdown · MD',
    )
    expect(preview().dataset.state).toBe('none')
    expect(m.textContent).toContain('No text preview for this file.')
  })

  it('loads and shows a text preview', async () => {
    const loadPreview = vi.fn(async () => '# Plan\n\nShip it.')
    await mount({ loadPreview })
    expect(loadPreview).toHaveBeenCalledWith('/Users/emma/Notes/plan.md')
    expect(preview().dataset.state).toBe('text')
    expect(preview().querySelector('pre')!.textContent).toBe('# Plan\n\nShip it.')
  })

  it('shows the loading state, then falls back to the summary for binary files', async () => {
    let resolve!: (v: string | null) => void
    const loadPreview = vi.fn(() => new Promise<string | null>((r) => (resolve = r)))
    await mount({ loadPreview, entry: { ...ENTRY, ext: 'pdf', name: 'a.pdf', path: '/a.pdf' } })
    expect(preview().dataset.state).toBe('loading')
    await act(async () => resolve(null))
    expect(preview().dataset.state).toBe('none')
  })

  it('uses the snippet when no loader is given or the loader fails', async () => {
    await mount({ entry: { ...ENTRY, snippet: 'matched excerpt' } })
    expect(preview().textContent).toContain('matched excerpt')
    act(() => root.unmount())
    root = createRoot(host)
    await mount({
      entry: { ...ENTRY, snippet: 'kept excerpt' },
      loadPreview: async () => {
        throw new Error('denied')
      },
    })
    expect(preview().dataset.state).toBe('text')
    expect(preview().textContent).toContain('kept excerpt')
  })

  it('shortens very long previews', async () => {
    await mount({ loadPreview: async () => 'x'.repeat(QUICK_LOOK_PREVIEW_MAX + 10) })
    expect(preview().querySelector('pre')!.textContent).toHaveLength(QUICK_LOOK_PREVIEW_MAX)
    expect(preview().textContent).toContain('Preview shortened.')
  })

  it('closes on Space and on Escape', async () => {
    const p = await mount()
    press(' ')
    expect(p.onClose).toHaveBeenCalledTimes(1)
    press('Escape')
    expect(p.onClose).toHaveBeenCalledTimes(2)
    expect(p.onOpenInEditor).not.toHaveBeenCalled()
  })

  it('opens in the editor on Enter and on the primary button', async () => {
    const p = await mount()
    press('Enter')
    expect(p.onClose).toHaveBeenCalledTimes(1)
    expect(p.onOpenInEditor).toHaveBeenCalledWith('/Users/emma/Notes/plan.md')
    act(() => document.querySelector<HTMLButtonElement>('[data-testid="quick-look-open"]')!.click())
    expect(p.onOpenInEditor).toHaveBeenCalledTimes(2)
  })

  it('steps with the arrow keys only when onStep is given', async () => {
    const onStep = vi.fn()
    await mount({ onStep })
    press('ArrowDown')
    press('ArrowUp')
    expect(onStep.mock.calls).toEqual([[1], [-1]])
    expect(document.querySelector('[aria-label="Next file"]')).not.toBeNull()

    act(() => root.unmount())
    root = createRoot(host)
    await mount()
    expect(document.querySelector('[aria-label="Next file"]')).toBeNull()
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    act(() => {
      document.body.dispatchEvent(down)
    })
    expect(down.defaultPrevented).toBe(false)
  })

  it('closes on a backdrop click only', async () => {
    const p = await mount()
    act(() => {
      modal()!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    })
    expect(p.onClose).not.toHaveBeenCalled()
    act(() => {
      modal()!.parentElement!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    })
    expect(p.onClose).toHaveBeenCalledTimes(1)
  })

  it('reloads the preview when stepping to another entry', async () => {
    const loadPreview = vi.fn(async (path: string) => `text of ${path}`)
    const p = await mount({ loadPreview })
    await act(async () =>
      root.render(
        createElement(QuickLookModal, {
          ...p,
          loadPreview,
          entry: { ...ENTRY, path: '/b.md', name: 'b.md' },
        }),
      ),
    )
    expect(preview().textContent).toBe('text of /b.md')
    expect(modal()!.textContent).toContain('b.md')
  })

  it('renders Korean labels', async () => {
    await mount({ lang: 'ko' })
    expect(modal()!.textContent).toContain('편집기에서 열기')
    expect(modal()!.textContent).toContain('위치')
  })

  it('returns focus to the opener when closed', async () => {
    const p = await mount()
    await act(async () => root.render(createElement(QuickLookModal, { ...p, entry: null })))
    expect(document.activeElement).toBe(opener)
  })
})
