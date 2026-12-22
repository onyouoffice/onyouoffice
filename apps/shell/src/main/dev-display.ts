/**
 * Development-only: open every window on a chosen monitor.
 *
 * Set ONYOU_DEV_DISPLAY to part of a display's name (for example
 * `DELL`) or to its index in screen.getAllDisplays(). Packaged builds
 * ignore it, and without the variable nothing changes.
 */
import { app, screen, type BrowserWindow, type Display } from 'electron'

function pickDisplay(wanted: string): Display | undefined {
  const displays = screen.getAllDisplays()
  if (/^\d+$/.test(wanted)) return displays[Number(wanted)]
  const needle = wanted.toLowerCase()
  return displays.find((d) => (d.label ?? '').toLowerCase().includes(needle))
}

function moveToDisplay(win: BrowserWindow, display: Display): void {
  const area = display.workArea
  const current = win.getBounds()
  if (screen.getDisplayMatching(current).id === display.id) return
  const width = Math.min(current.width, area.width)
  const height = Math.min(current.height, area.height)
  win.setBounds({
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    width,
    height,
  })
}

export function installDevDisplay(): void {
  const wanted = process.env.ONYOU_DEV_DISPLAY?.trim()
  if (app.isPackaged || !wanted) return
  app.on('browser-window-created', (_event, win) => {
    const display = pickDisplay(wanted)
    if (!display) return
    // Hidden helper windows (print, export) stay where they are.
    if (!win.isVisible()) {
      win.once('ready-to-show', () => moveToDisplay(win, display))
      win.once('show', () => moveToDisplay(win, display))
      return
    }
    moveToDisplay(win, display)
  })
}
