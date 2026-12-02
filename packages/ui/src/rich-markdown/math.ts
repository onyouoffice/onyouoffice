/**
 * Where math sits in a chat answer. Models write TeX four ways: `$…$` and
 * `\(…\)` inline, `$$…$$` and `\[…\]` as display blocks. Dollar signs are
 * also money, so an inline `$` pair counts as math only when (as in Pandoc)
 * the opening `$` is followed by a non-space, the closing one is preceded by
 * a non-space and not followed by a digit: "$5 and $10" stays text.
 */

/** inline math tokens, for the inline tokenizer's alternation */
export const INLINE_MATH_SOURCE = String.raw`\$(?=[^\s$])[^$\n]*?[^\s$\\]\$(?!\d)|\$[^\s$\d]\$(?!\d)|\\\([^\n]+?\\\)`

/** the TeX inside one inline math token, or undefined when it is not one */
export function inlineMathTex(token: string): string | undefined {
  if (token.startsWith('\\(') && token.endsWith('\\)')) return token.slice(2, -2).trim()
  if (token.length >= 3 && token.startsWith('$') && token.endsWith('$')) {
    return token.slice(1, -1)
  }
  return undefined
}

export type MathFence = '$$' | '\\]'

/**
 * A display-math opening line: the TeX on it, the fence that closes it, and
 * whether it closes on the same line ("$$ x^2 $$").
 */
export function openDisplayMath(
  line: string,
): { tex: string; close: MathFence; closed: boolean } | null {
  const t = line.trim()
  for (const [open, close] of [
    ['$$', '$$'],
    ['\\[', '\\]'],
  ] as const) {
    if (!t.startsWith(open)) continue
    const rest = t.slice(open.length)
    if (rest.length >= close.length && rest.endsWith(close)) {
      return { tex: rest.slice(0, -close.length).trim(), close, closed: true }
    }
    // "$$x" with text after a later "$$" is not a block of its own
    if (open === '$$' && rest.includes('$$')) return null
    return { tex: rest.trim(), close, closed: false }
  }
  return null
}

/** the TeX before a closing fence on a continuation line, or null when the block goes on */
export function closeDisplayMath(line: string, close: MathFence): string | null {
  const t = line.trimEnd()
  return t.endsWith(close) ? t.slice(0, -close.length) : null
}
