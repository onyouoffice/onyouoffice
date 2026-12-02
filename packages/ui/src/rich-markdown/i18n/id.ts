import type { zh } from './zh'

export const id = {
  copyCode: 'Salin',
  copied: 'Disalin',
  copyFailed: 'Tidak dapat menyalin',
  diagramLoading: 'Menggambar diagram…',
  diagramFailed: 'Diagram ini tidak dapat digambar. Sumbernya ada di bawah.',
} satisfies Record<keyof typeof zh, string>
