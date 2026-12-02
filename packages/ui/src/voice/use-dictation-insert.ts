import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'

// Han and kana runs join without a space; everything else gets one, as typed.
const NO_SPACE_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u

/** `text` spliced into `value` over [start, end), spaced from its neighbours like typing. */
export function spliceDictation(
  value: string,
  start: number,
  end: number,
  text: string,
): { next: string; caret: number } {
  const before = value.slice(0, start)
  const after = value.slice(end)
  const needsSpace = (a: string, b: string) =>
    a !== '' &&
    b !== '' &&
    !/\s/.test(a) &&
    !/\s/.test(b) &&
    !(NO_SPACE_SCRIPT.test(a) && NO_SPACE_SCRIPT.test(b))
  const lead = needsSpace(before.charAt(before.length - 1), text.charAt(0)) ? ' ' : ''
  const trail = needsSpace(text.charAt(text.length - 1), after.charAt(0)) ? ' ' : ''
  const insert = lead + text + trail
  return { next: before + insert + after, caret: before.length + insert.length }
}

/**
 * Inserts a dictated transcript into a controlled textarea at its caret (or over its
 * selection), as if typed there, then puts the caret after it. The textarea keeps its
 * selection while the mic button has the pointer, and its live value is the latest
 * controlled value. Mid-composition (IME) the insert waits for compositionend.
 */
export function useDictationInsert(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  value: string,
  onChange: (next: string) => void,
) {
  const composingRef = useRef(false)
  const pendingTextRef = useRef<string | null>(null)
  const pendingCaretRef = useRef<number | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const insert = useCallback(
    (text: string) => {
      const ta = textareaRef.current
      if (!ta) return
      if (composingRef.current) {
        pendingTextRef.current = (pendingTextRef.current ?? '') + text
        return
      }
      const { next, caret } = spliceDictation(ta.value, ta.selectionStart, ta.selectionEnd, text)
      pendingCaretRef.current = caret
      onChangeRef.current(next)
    },
    [textareaRef],
  )

  useLayoutEffect(() => {
    const caret = pendingCaretRef.current
    const ta = textareaRef.current
    if (caret === null || !ta) return
    pendingCaretRef.current = null
    ta.focus()
    ta.setSelectionRange(caret, caret)
  }, [value, textareaRef])

  const onCompositionStart = useCallback(() => {
    composingRef.current = true
  }, [])

  const onCompositionEnd = useCallback(() => {
    composingRef.current = false
    const pending = pendingTextRef.current
    if (pending === null) return
    pendingTextRef.current = null
    // after React has taken the composed text into the controlled value
    setTimeout(() => insert(pending), 0)
  }, [insert])

  return { insert, onCompositionStart, onCompositionEnd }
}
