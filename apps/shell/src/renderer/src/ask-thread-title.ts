/**
 * A conversation's automatic name, made from its first question without
 * asking a model: one line, markdown and leading request words aside, cut at
 * the end of the first sentence when that is short enough and otherwise at a
 * word boundary. A name the reader typed always wins over this one.
 */

/** the longest automatic name, ellipsis included */
export const AUTO_TITLE_MAX = 60

const MARKDOWN_NOISE = /[`*_#>[\]]+/g
/**
 * A sentence end: "!" or "?" before a space, a full stop before a space and
 * a capital, digit or letter of a caseless script (so "U.S. and" and
 * "e.g. the" go on), or a CJK full stop, exclamation or question mark.
 */
const SENTENCE_END = /[!?](?=\s)|\.(?=\s+[\p{Lu}\p{Lo}\d])|[。！？]/u

export function autoThreadTitle(question: string | undefined): string {
  const line = (question ?? '').replace(MARKDOWN_NOISE, ' ').replace(/\s+/g, ' ').trim()
  if (!line) return ''
  // Prefer a short subject when the user asks for a named deliverable.
  const subject =
    /^(.{1,44}?(?:이력서|자기소개서|계획서|보고서|예산표|제안서|발표 자료|일정표))(?:을|를)?\s*(?:만들고 싶(?:은데|어|어요)|만들어\s*줘|작성해\s*줘)[.!?~]*$/u.exec(
      line,
    )
  if (subject) return subject[1]!.replace(/에\s*지원할\s+(?=이력서|자기소개서)/u, ' 지원용 ')
  const end = SENTENCE_END.exec(line)
  if (end && end.index > 0 && end.index + 1 <= AUTO_TITLE_MAX && end.index + 1 < line.length) {
    const sentence = line.slice(0, end.index + 1).trim()
    // a sentence that is the whole question keeps its mark; a cut one drops a bare "."
    return sentence.length === line.length ? sentence : sentence.replace(/[.。]$/u, '')
  }
  if (line.length <= AUTO_TITLE_MAX) return line
  const room = line.slice(0, AUTO_TITLE_MAX - 1)
  const space = room.lastIndexOf(' ')
  // scripts without spaces (Chinese, Japanese, Thai) are cut at the limit
  const cut = space >= AUTO_TITLE_MAX / 2 ? room.slice(0, space) : room
  return `${cut.trimEnd()}…`
}

/** the name a chip and the column header show: the reader's, else the automatic one */
export function threadLabel(title: string | undefined, firstQuestion: string | undefined): string {
  const typed = title?.replace(/\s+/g, ' ').trim()
  return typed || autoThreadTitle(firstQuestion)
}

/** the longest name the reader can type (the store caps it the same way) */
export const THREAD_TITLE_MAX = 120

/** what a rename input commits: trimmed, one line, capped; empty clears the name */
export function cleanThreadTitle(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, THREAD_TITLE_MAX)
}
