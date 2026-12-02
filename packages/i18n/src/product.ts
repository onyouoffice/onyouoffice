import identity from './product-identity.json'

export const PRODUCT_NAME = identity.name
export const PRODUCT_FILE_NAME = identity.fileName
export const PRODUCT_COMMAND = identity.command
export const PRODUCT_APP_ID = identity.appId
export const PRODUCT_REPO_SLUG = identity.repository
export const PRODUCT_WEBSITE = identity.website
export const PRODUCT_CONTACT_EMAIL = identity.contact
export const PRODUCT_DATA_DIR = `.${PRODUCT_COMMAND}`
export const DEV_USER_DATA_DIR_NAME = `${PRODUCT_FILE_NAME}-Dev`

// Keep dictionary keys, package scopes and document identifiers mergeable.
const PRODUCT_TOKEN =
  /\{\{GenOffice\}\}|github\.com\/genspark-ai\/genoffice|https?:\/\/(?:[\w-]+\.)*(?:genoffice|genspark)\.ai(?:\/[^\s<>"')\x60]*)?|(?<![@\w.])GenOffice(?![\w])|(?<![@\w./-]|@genoffice)genoffice(?=[^\w.]|$)|(?<=~\/\.)genoffice(?=[/\s\x60]|$)/g

export function brandText(text: string): string {
  // The upstream editor dictionaries use the account vendor as a panel title.
  if (text === 'Genspark') return 'AI'
  return text.replace(PRODUCT_TOKEN, (token, offset: number) => {
    if (token === '{{GenOffice}}') return 'GenOffice'
    if (token === 'github.com/genspark-ai/genoffice') return `github.com/${PRODUCT_REPO_SLUG}`
    if (token.startsWith('http')) {
      // Relationship URIs identify data inside documents.
      if (token.startsWith('https://schemas.genspark.ai/')) return token
      return PRODUCT_WEBSITE
    }
    if (token === 'genoffice') return PRODUCT_COMMAND
    const suffix = text.slice(offset + token.length)
    return /^(?:\.(?:app|exe|dmg|zip|AppImage)\b|-(?:<|\d|Setup|Dev))/.test(suffix)
      ? PRODUCT_FILE_NAME
      : PRODUCT_NAME
  })
}
