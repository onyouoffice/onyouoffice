import type { zh } from './zh'

export const hi = {
  copyCode: 'कॉपी करें',
  copied: 'कॉपी हो गया',
  copyFailed: 'कॉपी नहीं हो सका',
  diagramLoading: 'आरेख बनाया जा रहा है…',
  diagramFailed: 'यह आरेख नहीं बनाया जा सका। इसका स्रोत नीचे है।',
} satisfies Record<keyof typeof zh, string>
