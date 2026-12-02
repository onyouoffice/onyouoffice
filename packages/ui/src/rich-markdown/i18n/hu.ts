import type { zh } from './zh'

export const hu = {
  copyCode: 'Másolás',
  copied: 'Kimásolva',
  copyFailed: 'Nem sikerült másolni',
  diagramLoading: 'Diagram rajzolása…',
  diagramFailed: 'Ezt a diagramot nem sikerült megrajzolni. A forrása lent látható.',
} satisfies Record<keyof typeof zh, string>
