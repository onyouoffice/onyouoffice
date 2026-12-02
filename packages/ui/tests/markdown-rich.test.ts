/** @vitest-environment jsdom */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/rich-markdown/loaders', async (importActual) => {
  const actual = await importActual<typeof import('../src/rich-markdown/loaders')>()
  return {
    ...actual,
    renderMermaid: vi.fn(async (code: string) => {
      if (code.includes('broken')) throw new Error('parse error')
      return `<svg data-diagram="${code.length}"></svg>`
    }),
  }
})

import { Markdown } from '../src/Markdown'
import { RICH_MARKDOWN } from '../src/rich-markdown'
import { ensureKatex, sanitizeMermaid } from '../src/rich-markdown/loaders'
import { inlineMathTex, openDisplayMath, closeDisplayMath } from '../src/rich-markdown/math'

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  // load KaTeX up front so renders are synchronous
  await ensureKatex()
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const render = async (text: string, rich = true, streaming = false): Promise<void> => {
  await act(async () => {
    root.render(
      createElement(Markdown, {
        text,
        rich: rich ? RICH_MARKDOWN : undefined,
        streaming,
        lang: 'en',
      }),
    )
  })
}

describe('rich chat answers', () => {
  it('leaves the plain renderer exactly as it was', async () => {
    await render('cost $x^2$\n\n```js\nlet a = 1\n```', false)
    expect(host.querySelector('.katex')).toBeNull()
    expect(host.textContent).toContain('$x^2$')
    expect(host.querySelector('.ai-md-code-copy')).toBeNull()
    expect(host.querySelector('pre.ai-md-pre code')?.textContent).toBe('let a = 1')
  })

  it('renders inline and display math', async () => {
    await render('Area is $\\pi r^2$ and \\(e^x\\).\n\n$$\n\\int_0^1 x\\,dx\n$$\n\n\\[a+b\\]')
    expect(host.querySelectorAll('.ai-md-math-inline .katex')).toHaveLength(2)
    expect(host.querySelectorAll('.ai-md-math .katex-display')).toHaveLength(2)
  })

  it('keeps money as text', async () => {
    await render('It costs $5 and $10, or between $5-$10.')
    expect(host.querySelector('.katex')).toBeNull()
    expect(host.textContent).toBe('It costs $5 and $10, or between $5-$10.')
  })

  it('does not treat dollars inside inline code as math', async () => {
    await render('run `echo $HOME $PATH` now')
    expect(host.querySelector('.katex')).toBeNull()
    expect(host.querySelector('code')?.textContent).toBe('echo $HOME $PATH')
  })

  it('shows an unclosed $$ as the text it was', async () => {
    await render('$$ is what we pay\nper month')
    expect(host.querySelector('.katex')).toBeNull()
    expect(host.textContent).toContain('$$ is what we pay')
    expect(host.textContent).toContain('per month')
  })

  it('shows a formula that does not parse as its source', async () => {
    await render('$$\\frac{1}{$$')
    expect(host.querySelector('.ai-md-math-src')?.textContent).toBe('\\frac{1}{')
  })

  it('gives code blocks their language and a copy button', async () => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await render('```python\nprint(1)\n```')
    expect(host.querySelector('.ai-md-code-lang')?.textContent).toBe('python')
    const button = host.querySelector<HTMLButtonElement>('.ai-md-code-copy')!
    expect(button.textContent).toBe('Copy')
    await act(async () => button.click())
    expect(writeText).toHaveBeenCalledWith('print(1)')
    expect(button.textContent).toBe('Copied')
  })

  it('draws a mermaid fence and shows the source when it cannot', async () => {
    vi.useFakeTimers()
    try {
      await render('```mermaid\nflowchart LR\n  A --> B\n```')
      await act(async () => {
        await vi.runAllTimersAsync()
      })
      expect(host.querySelector('.ai-md-diagram svg')).not.toBeNull()
      await render('```mermaid\nbroken\n```')
      await act(async () => {
        await vi.runAllTimersAsync()
      })
      expect(host.querySelector('.ai-md-diagram-failed pre code')?.textContent).toBe('broken')
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a streaming diagram waiting instead of failing it', async () => {
    vi.useFakeTimers()
    try {
      await render('```mermaid\nbroken', true, true)
      await act(async () => {
        await vi.runAllTimersAsync()
      })
      expect(host.querySelector('.ai-md-diagram-failed')).toBeNull()
      expect(host.querySelector('.ai-md-diagram-status')?.textContent).toBe('Drawing the diagram…')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('math tokens', () => {
  it('reads the TeX of inline tokens', () => {
    expect(inlineMathTex('$x$')).toBe('x')
    expect(inlineMathTex('\\( a \\)')).toBe('a')
    expect(inlineMathTex('$')).toBeUndefined()
  })

  it('opens and closes display blocks', () => {
    expect(openDisplayMath('$$ x^2 $$')).toEqual({ tex: 'x^2', close: '$$', closed: true })
    expect(openDisplayMath('\\[')).toEqual({ tex: '', close: '\\]', closed: false })
    expect(openDisplayMath('$$a$$ and $$b')).toBeNull()
    expect(openDisplayMath('plain')).toBeNull()
    expect(closeDisplayMath('x + 1 $$', '$$')).toBe('x + 1 ')
    expect(closeDisplayMath('x + 1', '$$')).toBeNull()
  })

  it('escapes image tags in diagrams', () => {
    expect(sanitizeMermaid('A["<img src=x>"]')).toBe('A["&lt;img src=x>"]')
    expect(sanitizeMermaid('A["<img/src=x>"]')).toBe('A["&lt;img/src=x>"]')
    expect(sanitizeMermaid('A["<imgx>"]')).toBe('A["<imgx>"]')
  })
})
