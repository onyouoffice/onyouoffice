import type { zh } from './zh'

export const ru = {
  copyCode: 'Копировать',
  copied: 'Скопировано',
  copyFailed: 'Не удалось скопировать',
  diagramLoading: 'Рисуем диаграмму…',
  diagramFailed: 'Не удалось нарисовать эту диаграмму. Её исходный код ниже.',
} satisfies Record<keyof typeof zh, string>
