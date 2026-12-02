import { beforeEach, describe, expect, it, vi } from 'vitest'

const theme = vi.hoisted(() => ({ shouldUseDarkColors: false }))
vi.mock('electron', () => ({ nativeTheme: theme }))

import {
  currentEditorBackground,
  refreshEditorViewBackgrounds,
  themeEditorView,
} from '../src/main/editor-view-background'

function fakeView() {
  let destroyed = false
  let onDestroyed: (() => void) | undefined
  return {
    setBackgroundColor: vi.fn(),
    webContents: {
      isDestroyed: () => destroyed,
      once: (_event: string, handler: () => void) => {
        onDestroyed = handler
      },
    },
    destroy() {
      destroyed = true
      onDestroyed?.()
    },
  }
}

describe('editor view background', () => {
  beforeEach(() => {
    theme.shouldUseDarkColors = false
  })

  it('follows the resolved UI theme', () => {
    expect(currentEditorBackground()).toBe('#ffffff')
    theme.shouldUseDarkColors = true
    expect(currentEditorBackground()).toBe('#1e1e1e')
  })

  it('paints a view at creation and repaints it on a theme change', () => {
    theme.shouldUseDarkColors = true
    const view = fakeView()
    themeEditorView(view as never)
    expect(view.setBackgroundColor).toHaveBeenLastCalledWith('#1e1e1e')
    theme.shouldUseDarkColors = false
    refreshEditorViewBackgrounds()
    expect(view.setBackgroundColor).toHaveBeenLastCalledWith('#ffffff')
  })

  it('forgets destroyed views', () => {
    const view = fakeView()
    themeEditorView(view as never)
    view.destroy()
    view.setBackgroundColor.mockClear()
    refreshEditorViewBackgrounds()
    expect(view.setBackgroundColor).not.toHaveBeenCalled()
  })
})
