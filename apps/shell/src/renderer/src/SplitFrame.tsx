import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ratioForPointer, type SplitLayout } from '../../shared/split-geometry'
import { SplitSidePicker } from './SplitSidePicker'

const px = (rect: { x: number; y: number; width: number; height: number }) => ({
  left: rect.x,
  top: rect.y,
  width: rect.width,
  height: rect.height,
})

/**
 * Split view chrome: the two editors are WebContentsViews placed by the main
 * process, which leaves a thin frame around each and a gap between them. This
 * paints into those gaps: the focused side's ring and the draggable divider.
 * While the right half is still empty it also hosts the picker there.
 * Rendered outside the zoomed `.app-frame` because the rects arrive in window
 * coordinates, unaffected by the interface scale.
 */
export function SplitFrame() {
  const [layout, setLayout] = useState<SplitLayout | null>(null)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ pointerId: number; frame: number | null; x: number } | null>(null)

  useEffect(() => {
    let alive = true
    void window.aiOfficeTabs.splitLayout().then((initial) => {
      if (alive) setLayout(initial)
    })
    const off = window.aiOfficeTabs.onSplitLayout(setLayout)
    return () => {
      alive = false
      off()
    }
  }, [])

  if (!layout) return null

  const sendRatio = (done = false) => {
    const current = drag.current
    if (!current) return
    current.frame = null
    window.aiOfficeTabs.setSplitRatio(ratioForPointer(layout.content, current.x), done)
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    // the press must keep reaching the divider while the pointer is over either editor view
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, frame: null, x: event.clientX }
    setDragging(true)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    current.x = event.clientX
    // one resize per frame: each one re-lays out two editor views
    if (current.frame === null) current.frame = requestAnimationFrame(() => sendRatio())
  }
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    if (current.frame !== null) cancelAnimationFrame(current.frame)
    current.frame = null
    sendRatio(true)
    drag.current = null
    setDragging(false)
  }

  return (
    <>
      <div className="split-frame" aria-hidden="true">
        <div
          className={`split-pane-ring ${layout.focused === 'left' ? 'focused' : ''}`}
          style={px(layout.left)}
        />
        <div
          className={`split-pane-ring ${layout.focused === 'right' ? 'focused' : ''}`}
          style={px(layout.right)}
        />
        <div
          className={`split-divider ${dragging ? 'dragging' : ''}`}
          style={px(layout.divider)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        />
      </div>
      {/* the split button left the right half empty: the picker fills the uncovered frame */}
      {layout.empty && <SplitSidePicker frame={layout.right} tabDrop={layout.dropping === true} />}
    </>
  )
}
