import { useLayoutEffect, type RefObject } from 'react'

const EDGE = 8
const GAP = 6

/** The editor composer is at the bottom, but Home can put it near the top.
 * Measure the actual menu so translations and a change of page also fit. */
export function useComposerPopover(
  open: boolean,
  trigger: RefObject<HTMLElement | null>,
  popup: RefObject<HTMLElement | null>,
  align: 'start' | 'end' = 'start',
): void {
  useLayoutEffect(() => {
    const button = trigger.current
    const menu = popup.current
    if (!open || !button || !menu) return

    menu.style.maxWidth = `calc(100vw - ${EDGE * 2}px)`
    const position = (): void => {
      const anchor = button.getBoundingClientRect()
      const { width, height } = menu.getBoundingClientRect()
      const rtl = getComputedStyle(button).direction === 'rtl'
      const alignRight = align === 'start' ? rtl : !rtl
      const x = alignRight ? anchor.right - width : anchor.left
      const left = Math.max(EDGE, Math.min(x, window.innerWidth - width - EDGE))
      const above = anchor.top - GAP - EDGE
      const below = window.innerHeight - anchor.bottom - GAP - EDGE
      // If the menu already fills the smaller side, give a growing list the larger one.
      const up = above >= below || height < above
      const room = Math.max(0, up ? above : below)
      menu.style.left = `${left}px`
      menu.style.top = up ? '' : `${anchor.bottom + GAP}px`
      menu.style.bottom = up ? `${window.innerHeight - anchor.top + GAP}px` : ''
      menu.style.setProperty('--composer-popover-room', `${room}px`)
    }
    position()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(position)
    observer?.observe(menu)
    observer?.observe(button)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, trigger, popup, align])
}
