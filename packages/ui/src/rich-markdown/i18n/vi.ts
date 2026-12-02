import type { zh } from './zh'

export const vi = {
  copyCode: 'Sao chép',
  copied: 'Đã sao chép',
  copyFailed: 'Không thể sao chép',
  diagramLoading: 'Đang vẽ sơ đồ…',
  diagramFailed: 'Không thể vẽ sơ đồ này. Mã nguồn ở bên dưới.',
} satisfies Record<keyof typeof zh, string>
