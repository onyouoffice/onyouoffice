export type SaveAsExportFormat = 'pdf' | 'html' | 'md'

const EXPORT_FORMAT_BY_EXTENSION: Record<string, SaveAsExportFormat> = {
  pdf: 'pdf',
  html: 'html',
  htm: 'html',
  md: 'md',
}

export const SAVE_AS_EXPORT_FILTERS = [
  { name: 'PDF', extensions: ['pdf'] },
  { name: 'HTML', extensions: ['html'] },
  { name: 'Markdown', extensions: ['md'] },
]

/** The export a Save As destination asks for; null means the document itself is saved there. */
export function saveAsExportFormat(filePath: string): SaveAsExportFormat | null {
  const extension = filePath.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''
  return EXPORT_FORMAT_BY_EXTENSION[extension] ?? null
}

/**
 * Formats the main process converts the saved .docx into itself: the dialog
 * result is a copy in that format, and the open document keeps saving to its
 * .docx.
 */
export type SaveAsConvertFormat = 'odt' | 'rtf'

const CONVERT_FORMAT_BY_EXTENSION: Record<string, SaveAsConvertFormat> = {
  odt: 'odt',
  rtf: 'rtf',
}

export const SAVE_AS_CONVERT_FILTERS: Record<
  SaveAsConvertFormat,
  { name: string; extensions: string[] }
> = {
  odt: { name: 'OpenDocument Text', extensions: ['odt'] },
  rtf: { name: 'Rich Text Format', extensions: ['rtf'] },
}

export function saveAsConvertFormat(filePath: string): SaveAsConvertFormat | null {
  const extension = filePath.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''
  return CONVERT_FORMAT_BY_EXTENSION[extension] ?? null
}

/**
 * The Save As filter list. A document converted from another format offers
 * that original format first, so saving back to it is one confirmation away.
 */
export function saveAsFilters(
  wordFilterName: string,
  originFormat: SaveAsConvertFormat | null,
): { name: string; extensions: string[] }[] {
  const word = { name: wordFilterName, extensions: ['docx'] }
  const converted = (Object.keys(SAVE_AS_CONVERT_FILTERS) as SaveAsConvertFormat[]).map(
    (format) => SAVE_AS_CONVERT_FILTERS[format],
  )
  if (originFormat) {
    const first = SAVE_AS_CONVERT_FILTERS[originFormat]
    return [first, word, ...converted.filter((f) => f !== first), ...SAVE_AS_EXPORT_FILTERS]
  }
  return [word, ...converted, ...SAVE_AS_EXPORT_FILTERS]
}

/**
 * The original a converted copy writes back to, in a format Save As can write
 * (an `.ott` template maps to `.odt` beside it). Save As does not suggest this
 * path itself: it suggests "<name> (converted).<ext>" next to it.
 */
export function originSaveAsPath(originPath: string): string {
  return originPath.replace(/\.ott$/i, '.odt')
}
