import { defineStrings, type Lang } from '@genoffice/i18n'
import { zh } from './i18n/zh'
import { en } from './i18n/en'
import { ja } from './i18n/ja'
import { ko } from './i18n/ko'
import { fr } from './i18n/fr'
import { de } from './i18n/de'
import { es } from './i18n/es'
import { th } from './i18n/th'
import { id } from './i18n/id'
import { ru } from './i18n/ru'
import { ar } from './i18n/ar'
import { pt } from './i18n/pt'
import { it } from './i18n/it'
import { pl } from './i18n/pl'
import { cs } from './i18n/cs'
import { nl } from './i18n/nl'
import { ms } from './i18n/ms'
import { he } from './i18n/he'
import { hi } from './i18n/hi'
import { zhTW } from './i18n/zh-TW'
import { vi } from './i18n/vi'
import { tr } from './i18n/tr'
import { hu } from './i18n/hu'

/**
 * Agent side panel. One shard per locale under `i18n/`; zh defines the key
 * set and a missing key or locale is a type error. `{agent}` is replaced with
 * the agent name.
 */
export type AgentPanelStrings = Record<keyof typeof zh, string>

const STRINGS = defineStrings({
  zh,
  en,
  ja,
  ko,
  fr,
  de,
  es,
  th,
  id,
  ru,
  ar,
  pt,
  it,
  pl,
  cs,
  nl,
  ms,
  he,
  hi,
  'zh-TW': zhTW,
  vi,
  tr,
  hu,
})

export function agentPanelStrings(lang: Lang): AgentPanelStrings {
  return STRINGS[lang] ?? STRINGS.en
}

export function withAgent(text: string, agent: string): string {
  return text.replace('{agent}', agent)
}
