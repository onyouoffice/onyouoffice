import type { Lang } from '@genoffice/i18n'

/**
 * Labels for the line an editor's AI panel shows when its path kept a
 * conversation from an earlier file (deleted or moved away outside the app,
 * then a different file appeared at the same path). All editors share them.
 */
export interface AiPreviousChatLabels {
  /** the one-line notice above the chat */
  notice: string
  /** button: show the earlier conversation */
  show: string
  /** button: hide it again */
  hide: string
  /** under the shown conversation: whose it is, and that the AI does not see it */
  shownNote: string
}

const EN: AiPreviousChatLabels = {
  notice: 'A previous conversation for a file with this name is available.',
  show: 'Show',
  hide: 'Hide',
  shownNote: 'This conversation belongs to an earlier file with this name. The AI does not see it.',
}

const KO: AiPreviousChatLabels = {
  notice: '같은 이름의 이전 파일에서 나눈 대화가 있습니다.',
  show: '보기',
  hide: '숨기기',
  shownNote: '같은 이름의 이전 파일에서 나눈 대화입니다. AI는 이 대화를 보지 않습니다.',
}

// Other languages use the English text until they are translated.
export const AI_PREVIOUS_CHAT_LABELS: Record<Lang, AiPreviousChatLabels> = {
  zh: EN,
  en: EN,
  ja: EN,
  ko: KO,
  fr: EN,
  de: EN,
  es: EN,
  th: EN,
  id: EN,
  ru: EN,
  ar: EN,
  pt: EN,
  it: EN,
  pl: EN,
  cs: EN,
  nl: EN,
  ms: EN,
  he: EN,
  hi: EN,
  'zh-TW': EN,
  vi: EN,
  tr: EN,
  hu: EN,
}
