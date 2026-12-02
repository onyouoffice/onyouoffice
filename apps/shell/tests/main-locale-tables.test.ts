import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { strings } from '../src/renderer/src/strings'

/**
 * The main-process locale table (src/main/index.ts) is an inline object handed
 * to createI18n, so it cannot be imported to assert on it — the values are read
 * out of the source instead, the same way home-duplicate-atomic.test.ts does.
 *
 * What is pinned here is a real bug that shipped: the pt block carried the
 * Spanish "Archivos de texto" instead of the Portuguese "Arquivos de texto", so
 * Portuguese users saw a Spanish dialog filter. The two words differ by one
 * letter, which is why a check that only compares key sets never caught it.
 */
const source = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')

/** One locale's slice of the table, from its `xx: {` header to the next one. */
function localeBlock(locale: string): string {
  const start = source.search(new RegExp(`\\n {2}${locale}: \\{`))
  if (start < 0) throw new Error(`no ${locale} block in the main-process locale table`)
  const rest = source.slice(start + 1)
  const end = rest.search(/\n {2}\S+: \{/)
  return end < 0 ? rest : rest.slice(0, end)
}

function filterMarkdownIn(locale: string): string {
  const value = localeBlock(locale).match(/filterMarkdown: '([^']*)'/)?.[1]
  if (value === undefined) throw new Error(`no filterMarkdown in the ${locale} block`)
  return value
}

describe('the text-file dialog filter', () => {
  it('is Portuguese in the pt block', () => {
    expect(filterMarkdownIn('pt')).toBe('Arquivos de texto (Markdown, TXT, JSON)')
  })

  it('is still Spanish in the es block', () => {
    // the es string is correct there; fixing pt must not "fix" es as well
    expect(filterMarkdownIn('es')).toBe('Archivos de texto (Markdown, TXT, JSON)')
  })
})

/**
 * File > New, the "+" menu and the Dock menu name each kind of file the way
 * the Home quick-create cards do: plain nouns ("Document", "Spreadsheet"),
 * with no "AI" prefix. The cards' labels are the reference, so each locale of
 * the menu must match them.
 */
describe('the File > New menu labels', () => {
  const kinds = ['Doc', 'Sheet', 'Slide', 'Markdown', 'Html', 'Pdf'] as const

  it.each(Object.keys(strings))('match the quick-create cards in %s', (locale) => {
    const block = localeBlock(locale.includes('-') ? `'${locale}'` : locale)
    const card = strings[locale as keyof typeof strings] as Record<string, string>
    for (const kind of kinds) {
      expect(block.match(new RegExp(`menuNew${kind}: '([^']*)'`))?.[1]).toBe(card[`new${kind}`])
    }
  })

  it('never says "AI" in front of a file kind', () => {
    const labels = [...source.matchAll(/menuNew\w+: '([^']*)'/g)].map((match) => match[1])
    expect(labels.length).toBeGreaterThanOrEqual(6 * 19)
    for (const label of labels) expect(label).not.toMatch(/^AI /)
  })
})
