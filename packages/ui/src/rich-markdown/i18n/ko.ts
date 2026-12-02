import type { zh } from './zh'

export const ko = {
  copyCode: '복사',
  copied: '복사됨',
  copyFailed: '복사하지 못함',
  diagramLoading: '다이어그램을 그리는 중…',
  diagramFailed: '이 다이어그램을 그리지 못했습니다. 원본은 아래에 있습니다.',
} satisfies Record<keyof typeof zh, string>
