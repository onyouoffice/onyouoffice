/** constructs a filter could not represent, tallied by kind */
export class Drops {
  private readonly counts = new Map<string, number>()

  add(what: string, count = 1): void {
    if (count <= 0) return
    this.counts.set(what, (this.counts.get(what) ?? 0) + count)
  }

  list(): Array<{ what: string; count: number }> {
    return [...this.counts].map(([what, count]) => ({ what, count }))
  }
}

/** document parts outside the body flow that this export does not carry */
export function countSideParts(
  parsed: {
    footnotes?: Array<{ text: string }>
    endnotes?: Array<{ text: string }>
    comments?: unknown[]
    headerParas?: unknown[] | null
    footerParas?: unknown[] | null
    headerText?: string | null
  },
  drops: Drops,
): void {
  // notes with no text are Word's separator notes, present in every file
  drops.add('footnotes', (parsed.footnotes ?? []).filter((note) => note.text.trim()).length)
  drops.add('endnotes', (parsed.endnotes ?? []).filter((note) => note.text.trim()).length)
  drops.add('comments', parsed.comments?.length ?? 0)
  if (parsed.headerParas?.length || parsed.footerParas?.length || parsed.headerText?.trim())
    drops.add('headers-footers')
}
