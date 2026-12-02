/** Render-error boundaries: a throwing child shows the fallback instead of
    blanking the editor, and the recovery actions work. */
import { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { EditorErrorBoundary, PageLayerBoundary } from '../src/renderer/RenderErrorBoundary'
import { LocaleProvider } from '../src/renderer/i18n/locale'
import { strings } from '../src/renderer/i18n/strings'

let root: Root | null = null
let container: HTMLDivElement | null = null
let consoleError: ReturnType<typeof vi.spyOn>

beforeAll(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  ;(window as unknown as { pdfApi: unknown }).pdfApi = { onLanguageChanged: () => () => {} }
})

beforeEach(() => {
  // React logs every caught render error; the boundary logs it too
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  if (root) await act(async () => root?.unmount())
  container?.remove()
  root = null
  container = null
  consoleError.mockRestore()
})

const en = strings.en

/** throws while `state.broken` is set */
const state = { broken: true }
function Fragile({ label }: { label: string }) {
  if (state.broken) throw new Error('render failed')
  return createElement('span', null, label)
}

async function mount(node: ReturnType<typeof createElement>) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(createElement(LocaleProvider, { initial: 'en' }, node))
  })
  return container
}

describe('EditorErrorBoundary', () => {
  it('shows the reload message instead of a blank editor and reports the error', async () => {
    state.broken = true
    const onError = vi.fn()
    const onReload = vi.fn()
    const el = await mount(
      createElement(
        EditorErrorBoundary,
        { onError, onReload },
        createElement(Fragile, { label: 'editor' }),
      ),
    )
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(en.editorRenderErrorTitle)
    expect(el.textContent).toContain(en.editorRenderErrorBody)
    expect(onError).toHaveBeenCalledTimes(1)
    const button = el.querySelector('button')!
    expect(button.textContent).toBe(en.editorRenderErrorReload)
    await act(async () => button.click())
    expect(onReload).toHaveBeenCalledTimes(1)
  })

  it('renders its children when nothing throws', async () => {
    state.broken = false
    const el = await mount(
      createElement(EditorErrorBoundary, null, createElement(Fragile, { label: 'editor ok' })),
    )
    expect(el.textContent).toBe('editor ok')
  })
})

describe('PageLayerBoundary', () => {
  it('keeps a failed layer to its page and the rest of the editor on screen', async () => {
    state.broken = true
    const el = await mount(
      createElement(
        EditorErrorBoundary,
        null,
        createElement('div', null, [
          createElement(
            PageLayerBoundary,
            { key: 'a' },
            createElement(Fragile, { label: 'layer' }),
          ),
          createElement('span', { key: 'b' }, 'other page'),
        ]),
      ),
    )
    expect(el.textContent).toContain('other page')
    expect(el.textContent).toContain(en.pageLayerRenderError)
    expect(el.textContent).not.toContain(en.editorRenderErrorTitle)
    expect(el.querySelector('.pdf-page-layer-error')).not.toBeNull()
  })

  it('Try again re-renders the layer once it can render', async () => {
    state.broken = true
    const el = await mount(
      createElement(PageLayerBoundary, { layer: false }, createElement(Fragile, { label: 'page' })),
    )
    expect(el.querySelector('.pdf-page-broken')?.textContent).toContain(en.pageRenderError)
    state.broken = false
    await act(async () => el.querySelector('button')!.click())
    expect(el.textContent).toBe('page')
  })

  it('a click on the page notice does not reach the page underneath', async () => {
    state.broken = true
    const onPageClick = vi.fn()
    const el = await mount(
      createElement(
        'div',
        { onClick: onPageClick, onMouseDown: onPageClick },
        createElement(PageLayerBoundary, null, createElement(Fragile, { label: 'layer' })),
      ),
    )
    const button = el.querySelector('button')!
    await act(async () => {
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      button.click()
    })
    expect(onPageClick).not.toHaveBeenCalled()
  })

  it('a new reset key (another document) clears the error', async () => {
    state.broken = true
    let setDoc!: (v: number) => void
    function Host() {
      const [doc, set] = useState(1)
      setDoc = set
      return createElement(
        PageLayerBoundary,
        { resetKey: doc },
        createElement(Fragile, { label: `doc ${doc}` }),
      )
    }
    const el = await mount(createElement(Host))
    expect(el.textContent).toContain(en.pageLayerRenderError)
    state.broken = false
    await act(async () => setDoc(2))
    expect(el.textContent).toBe('doc 2')
  })
})
