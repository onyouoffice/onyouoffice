/**
 * Every extension the suite opens, by the app family that takes it. The open
 * route, the open dialog, launch arguments, drops, the folder tree and the
 * sidebar filters all derive from this table, so a format is added once.
 */
export const OPENABLE_FAMILIES = {
  docx: ['docx', 'doc', 'dot', 'odt', 'ott', 'rtf', 'hwpx', 'hwp'],
  xlsx: ['xlsx', 'xlsm', 'xls', 'csv', 'tsv', 'ods', 'ots'],
  pptx: ['pptx', 'ppt', 'odp', 'otp'],
  pdf: ['pdf'],
  md: ['md', 'markdown', 'txt', 'json'],
  html: ['html', 'htm'],
  whiteboard: ['whiteboard', 'vsdx', 'vsdm'],
} as const satisfies Record<string, readonly string[]>

export type OpenableFamily = keyof typeof OPENABLE_FAMILIES

/**
 * WHITEBOARD_ENABLED gates the whiteboard editor: its Home card and filter,
 * the open route for .whiteboard and Visio drawings, and the installer's file
 * associations. Off until the editor has been through product review; the
 * code stays, and with the switch off those files are simply not opened.
 */
export const WHITEBOARD_ENABLED: boolean = false

export const OPENABLE_EXTENSIONS: readonly string[] = (
  Object.entries(OPENABLE_FAMILIES) as [OpenableFamily, readonly string[]][]
)
  .filter(([family]) => WHITEBOARD_ENABLED || family !== 'whiteboard')
  .flatMap(([, extensions]) => extensions)

/** Recognized formats nothing opens: they get an explanation instead of silence. */
export const KNOWN_UNSUPPORTED_EXTENSIONS: readonly string[] = [
  'pps',
  'xlsb',
  'pages',
  'key',
  'numbers',
  'vsd',
]

export function extensionPattern(extensions: readonly string[]): RegExp {
  return new RegExp(`\\.(${extensions.join('|')})$`, 'i')
}
