import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { Markdown } from '@genoffice/ui'

/** Only pace large bursts. Never delay a completed answer or a replacement turn. */
export function nextAnswerFrame(shown: string, target: string): string {
  const gap = target.length - shown.length
  if (gap <= 12 || gap > 2048 || !target.startsWith(shown)) return target
  const end = shown.length + Math.max(12, Math.ceil(gap / 2))
  // Keep a combining sequence or emoji together at the boundary.
  const boundary = segments?.segment(target).containing(end - 1)
  return boundary ? target.slice(0, boundary.index + boundary.segment.length) : target
}

const segments =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export function StreamingAnswer(props: ComponentProps<typeof Markdown>) {
  const { text, streaming } = props
  const [shown, setShown] = useState(() => (streaming ? nextAnswerFrame('', text) : text))
  const latest = useRef(text)
  useLayoutEffect(() => {
    latest.current = text
  }, [text])
  const pending = !!streaming && shown !== text
  const immediate = !text.startsWith(shown) || text.length - shown.length <= 12
  useLayoutEffect(() => {
    if (!pending) return
    if (immediate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(latest.current)
      return
    }
    // New tokens update the target without restarting the frame timer.
    const frame = requestAnimationFrame(() => setShown(nextAnswerFrame(shown, latest.current)))
    return () => cancelAnimationFrame(frame)
  }, [shown, pending, immediate])
  return <Markdown {...props} text={pending && text.startsWith(shown) ? shown : text} />
}
