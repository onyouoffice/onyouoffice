/**
 * The Spelling and Grammar dialog's Check grammar box runs an AI check: it goes
 * with the editor's own AI entries, and a tick saved earlier starts nothing.
 */
import { Editor } from '@tiptap/core'
import { createElement, act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EDITOR_AI_ENTRIES_ENABLED } from '@genoffice/ui/features'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { CHECK_GRAMMAR_KEY } from '../src/renderer/grammar-pref'

const checkGrammar = vi.hoisted(() => vi.fn(() => new Promise(() => undefined)))
vi.mock('../src/renderer/ai/grammar', async (actual) => ({
  ...(await actual<typeof import('../src/renderer/ai/grammar')>()),
  checkGrammar,
}))

const { SpellingDialog } = await import('../src/renderer/components/SpellingDialog')

afterEach(() => {
  localStorage.removeItem(CHECK_GRAMMAR_KEY)
  checkGrammar.mockClear()
})

describe.skipIf(EDITOR_AI_ENTRIES_ENABLED)('Spelling and Grammar, editor AI entries off', () => {
  it('shows no Check grammar box and starts no check from a saved tick', () => {
    localStorage.setItem(CHECK_GRAMMAR_KEY, '1')
    Object.assign(window, {
      desktop: { ...(window.desktop ?? {}), spellIsMisspelled: () => false },
    })
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: editorExtensions,
      content: {
        type: 'doc',
        content: [{ type: 'docParagraph', content: [{ type: 'text', text: 'Plain words.' }] }],
      },
    })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => root.render(createElement(SpellingDialog, { editor, onClose: () => {} })))
    expect(container.querySelector('input[name="checkGrammar"]')).toBeNull()
    expect(checkGrammar).not.toHaveBeenCalled()
    // the saved choice is kept for when the entries come back
    expect(localStorage.getItem(CHECK_GRAMMAR_KEY)).toBe('1')
    act(() => root.unmount())
    container.remove()
    editor.destroy()
  })
})
