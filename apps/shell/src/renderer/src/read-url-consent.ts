/**
 * read_url consent: a URL the user typed in this conversation is read at
 * once; any other URL (one the model built, or a typed one with a changed
 * query) needs an explicit yes first, so page or document text cannot be
 * smuggled out in a query string without the user seeing it.
 */

/** characters that end a sentence around a link rather than belong to it */
const TRAILING_PUNCTUATION = /[.,;:!?'"`»”’)\]}>]+$/

/** the URL as it would be fetched, '' when it does not parse as http(s) */
export function normalizeReadUrl(raw: string): string {
  try {
    const url = new URL(raw.trim())
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : ''
  } catch {
    return ''
  }
}

function trimLink(link: string): string {
  let out = link
  for (;;) {
    const next = out.replace(TRAILING_PUNCTUATION, (tail) => {
      // a closing parenthesis that opens inside the link stays: wiki/Foo_(bar)
      if (
        tail.startsWith(')') &&
        (out.match(/\(/g)?.length ?? 0) > (out.slice(0, -tail.length).match(/\)/g)?.length ?? 0)
      ) {
        return ')'
      }
      return ''
    })
    if (next === out) return out
    out = next
  }
}

/** every http(s) link in the given texts, normalized; queries kept exactly */
export function userTypedUrls(texts: readonly string[]): Set<string> {
  const found = new Set<string>()
  for (const text of texts) {
    for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
      const href = normalizeReadUrl(trimLink(match[0]))
      if (href) found.add(href)
    }
  }
  return found
}

export const READ_URL_DECLINED = 'The user declined to let this URL be fetched. Do not retry it.'

/**
 * Resolves when the URL may be fetched: it was typed by the user, or the user
 * said yes. Rejects with READ_URL_DECLINED otherwise.
 */
export async function ensureReadUrlAllowed(
  url: string,
  userTexts: readonly string[],
  confirm: (message: string) => boolean,
): Promise<void> {
  const href = normalizeReadUrl(url)
  if (href && userTypedUrls(userTexts).has(href)) return
  if (confirm(`Allow Onyou Office to fetch this URL?\n\n${url}`)) return
  throw new Error(READ_URL_DECLINED)
}
