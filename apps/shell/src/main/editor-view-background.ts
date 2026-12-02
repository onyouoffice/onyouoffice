import { nativeTheme } from 'electron'
import type { WebContentsView } from 'electron'

import { editorViewBackground } from './window-background'

/// Editor tabs are WebContentsViews; without a background Chromium paints
/// white until the editor's first frame, which flashes in dark mode. Every
/// editor view gets the current theme's surface color at creation and keeps
/// following the theme while it lives (split halves and detached windows
/// reuse the same view objects).

const themedViews = new Set<WebContentsView>()

/// The background for editor views and windows in the current UI theme.
/// `nativeTheme.themeSource` follows the stored UI theme (light/dark/system),
/// so `shouldUseDarkColors` is the resolved choice.
export function currentEditorBackground(): string {
  return editorViewBackground(nativeTheme.shouldUseDarkColors)
}

/// Paint `view` in the current theme's background and keep it in sync.
export function themeEditorView<T extends WebContentsView>(view: T): T {
  view.setBackgroundColor(currentEditorBackground())
  themedViews.add(view)
  view.webContents.once('destroyed', () => themedViews.delete(view))
  return view
}

/// Re-apply the background after a theme change (Settings or the OS in system mode).
export function refreshEditorViewBackgrounds(): void {
  const color = currentEditorBackground()
  for (const view of themedViews) {
    if (view.webContents.isDestroyed()) {
      themedViews.delete(view)
      continue
    }
    view.setBackgroundColor(color)
  }
}
