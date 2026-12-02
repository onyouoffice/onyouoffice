import type { zh } from './zh'

export const en = {
  copyCode: 'Copy',
  copied: 'Copied',
  copyFailed: 'Could not copy',
  diagramLoading: 'Drawing the diagram…',
  diagramFailed: 'This diagram could not be drawn. Its source is below.',
} satisfies Record<keyof typeof zh, string>
