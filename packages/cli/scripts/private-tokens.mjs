// Identifiers that must never reach the public npm package. Spelled as char
// codes so the public source does not carry them as plain text while the
// guard still blocks them exactly (case-insensitive, any substring).
const TOKENS = [[100, 111, 100, 97, 109]]

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const privateTokens = () => TOKENS.map((codes) => String.fromCharCode(...codes))

/** case-insensitive matcher for every private token, plus any extra regex sources */
export function privatePattern(...extra) {
  return new RegExp([...privateTokens().map(escape), ...extra].join('|'), 'i')
}
