export type ExactTextEdit =
  { find: string; replace: string } | { find: string; style: 'bold' | 'italic' | 'underline' }

/** A complete imperative with quoted literals. No model-supplied instructions. */
export function parseExactTextEdit(instruction: string): ExactTextEdit | null {
  if (instruction.length > 600 || /[\r\n\t\\]/.test(instruction)) return null
  const parts = instruction.trim().split(/("[^"]+"|'[^']+'|“[^”]+”|‘[^’]+’)/)
  if (parts.length !== 3 && parts.length !== 5) return null
  const command = parts
    .map((p, i) => (i % 2 ? '#' : p))
    .join('')
    .replace(/ +/g, ' ')
  const find = parts[1]!.slice(1, -1)
  if (!find.trim() || /["'“”‘’]/.test(find)) return null
  if (parts.length === 3) {
    const match =
      /^(?:please )?make # (bold|italic|underlined)[.!]?$/i.exec(command) ??
      /^# *(?:을|를)? *(굵게|기울임꼴로|밑줄) *(?:해|표시해|적용해) *(?:줘|주세요)?[.!]?$/.exec(
        command,
      )
    if (!match) return null
    const style = match[1]!.toLowerCase()
    return {
      find,
      style:
        style === 'bold' || style === '굵게'
          ? 'bold'
          : style === 'italic' || style === '기울임꼴로'
            ? 'italic'
            : 'underline',
    }
  }
  if (
    !/^(?:please )?(?:replace # with #|change # to #)[.!]?$/i.test(command) &&
    !/^# *(?:을|를)? *# *(?:으로|로) *(?:바꿔|변경해|교체해|수정해) *(?:줘|주세요)?[.!]?$/.test(
      command,
    )
  )
    return null
  const replace = parts[3]!.slice(1, -1)
  return find === replace || !replace.trim() || /["'“”‘’]/.test(replace) ? null : { find, replace }
}
