// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { IContextMenuService } from '@univerjs/ui'

import { dismissContextMenuOnLeave } from '../src/renderer/cell-context-menu'

function fakeMenu() {
  const menu = {
    visible: true,
    hides: 0,
    hideContextMenu() {
      menu.visible = false
      menu.hides++
    },
  }
  return menu
}

describe('dismissContextMenuOnLeave', () => {
  it('closes the open menu on Escape', () => {
    const menu = fakeMenu()
    const off = dismissContextMenuOnLeave(menu as unknown as IContextMenuService)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(menu.hides).toBe(1)
    off.dispose()
  })

  it('closes the open menu when the window loses focus', () => {
    const menu = fakeMenu()
    const off = dismissContextMenuOnLeave(menu as unknown as IContextMenuService)
    window.dispatchEvent(new Event('blur'))
    expect(menu.hides).toBe(1)
    off.dispose()
  })

  it('leaves other keys and a closed menu alone, and stops after dispose', () => {
    const menu = fakeMenu()
    const off = dismissContextMenuOnLeave(menu as unknown as IContextMenuService)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(menu.hides).toBe(0)
    off.dispose()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(menu.hides).toBe(0)
  })
})
