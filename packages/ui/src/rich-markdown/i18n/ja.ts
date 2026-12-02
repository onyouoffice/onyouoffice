import type { zh } from './zh'

export const ja = {
  copyCode: 'コピー',
  copied: 'コピーしました',
  copyFailed: 'コピーできませんでした',
  diagramLoading: '図を描画しています…',
  diagramFailed: 'この図は描画できませんでした。ソースを下に表示します。',
} satisfies Record<keyof typeof zh, string>
