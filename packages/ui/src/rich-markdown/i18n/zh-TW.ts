import type { zh } from './zh'

export const zhTW = {
  copyCode: '複製',
  copied: '已複製',
  copyFailed: '無法複製',
  diagramLoading: '正在繪製圖表…',
  diagramFailed: '無法繪製此圖表，下方是它的原始碼。',
} satisfies Record<keyof typeof zh, string>
