import type { Slide } from '@genoffice/pptx-engine'
import { REVIEW_LIMIT, reviewPair, type ReviewPreview } from '@genoffice/ui/chat-column-bridge'
import { canDiscardAi, sessions } from './session-state'

function textOf(slide: Slide | undefined): string {
  if (!slide) return ''
  return slide.elements
    .flatMap((element) =>
      element.type === 'text' || element.type === 'shape'
        ? (element.text?.paragraphs
            .map((p) => p.runs.map((r) => r.text).join(''))
            .filter(Boolean) ?? [])
        : [],
    )
    .join('\n')
}

/** A title edit should not put a slide's unchanged paragraphs between the old and new titles. */
function changedText(before: string, after: string) {
  const a = before.split('\n')
  const b = after.split('\n')
  let start = 0
  let end = 0
  const shorter = Math.min(a.length, b.length)
  while (start < shorter && a[start] === b[start]) start++
  while (start + end < shorter && a[a.length - end - 1] === b[b.length - end - 1]) end++
  const excerpt = (lines: string[]) => lines.slice(start, lines.length - end).join('\n')
  return { before: excerpt(a), after: excerpt(b) }
}

/** Compare slide parts by path so inserting a slide does not shift every later comparison. */
export function previewSlideText(
  before: readonly Slide[],
  after: readonly Slide[],
): ReviewPreview | null {
  const old = new Map(before.map((s) => [s.path, s]))
  const current = new Set(after.map((s) => s.path))
  const result: ReviewPreview = { changes: [], limited: false }
  const add = (prev: Slide | undefined, next: Slide | undefined, index: number) => {
    if (prev === next) return
    if (result.changes.length >= REVIEW_LIMIT) {
      result.limited = true
      return
    }
    const a = textOf(prev)
    const b = textOf(next)
    if (a === b) return
    const pair = reviewPair({ location: String(index + 1), ...changedText(a, b) })
    result.limited ||= pair.limited
    result.changes.push(pair.change)
  }
  after.forEach((slide, i) => add(old.get(slide.path), slide, i))
  before.forEach((slide, i) => {
    if (!current.has(slide.path)) add(slide, undefined, i)
  })
  return result.changes.length ? result : null
}

export function slideReviewPreview(id: number): ReviewPreview | null {
  const session = sessions.get(id)
  if (!session || !canDiscardAi(session) || !session.aiRollback?.after) return null
  return previewSlideText(session.aiRollback.before.slides, session.aiRollback.after.slides)
}
