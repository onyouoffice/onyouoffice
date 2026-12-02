import type { Lang } from '@genoffice/i18n'

/** Onboarding's last step (chat setup, crash-report consent) and Settings › General. */
export interface FirstRunStrings {
  /** lead line above the one-click choices */
  setupLead: string
  /** shown while the plans and local apps are being looked for */
  setupChecking: string
  /** nothing found on this computer */
  setupNone: string
  /** before the user looked for a plan: nothing local was found */
  setupAsk: string
  /** button: run the codex and claude programs to look for a signed-in plan */
  findPlans: string
  useChatgpt: string
  useClaude: string
  /** `{name}` is Ollama or LM Studio */
  useLocal: string
  setUpLater: string
  /** opens Settings › Models */
  moreInSettings: string
  /** saving the choice failed */
  setupFailed: string
  /** Settings › General switch and the onboarding checkbox */
  crashTitle: string
  crashDesc: string
  /** onboarding's shorter line under the crash-report checkbox */
  crashShort: string
  /** welcome step: the slogan in two lines, then one line under it */
  welcomeTitle: [string, string]
  welcomeSubtitle: string
  /** welcome step: what people ask for, shown as chips */
  welcomeExamples: string
  /** last step: title and the line under it */
  startTitle: string
  startSubtitle: string
}

const en: FirstRunStrings = {
  setupLead: 'Pick what answers your chats. You can change it any time.',
  setupChecking: 'Looking for plans and apps on this computer…',
  setupNone: 'No signed-in plan or local model was found on this computer.',
  setupAsk: 'Already use ChatGPT or Claude on this computer? Look for your plan, or set up later.',
  findPlans: 'Find my ChatGPT or Claude plan',
  useChatgpt: 'Use ChatGPT plan',
  useClaude: 'Use Claude plan',
  useLocal: 'Use {name} on this computer',
  setUpLater: 'Set up later',
  moreInSettings: 'More options in Settings',
  setupFailed: 'That did not work. Try again or open Settings.',
  crashTitle: 'Send crash reports',
  crashDesc:
    'When something breaks, send the error, where it happened in the code, and the app and system version. Never document contents, chat text or prompts. File paths, user names and email addresses are removed first.',
  crashShort: 'Error details only. Never your documents, chats or prompts.',
  welcomeTitle: ['Your office.', 'Agents on it.'],
  welcomeSubtitle: 'Imagine it. Your agents will make it.',
  welcomeExamples: 'For example',
  startTitle: 'Get set up',
  startSubtitle: 'Free, open-source editors. Bring your own AI, or none.',
}

const ko: FirstRunStrings = {
  setupLead: '채팅에 답할 모델을 골라 주세요. 언제든 바꿀 수 있어요.',
  setupChecking: '이 컴퓨터에서 요금제와 앱을 찾는 중…',
  setupNone: '이 컴퓨터에서 로그인된 요금제나 로컬 모델을 찾지 못했어요.',
  setupAsk:
    '이 컴퓨터에서 ChatGPT나 Claude를 이미 쓰고 있나요? 요금제를 찾아보거나 나중에 설정하세요.',
  findPlans: '내 ChatGPT·Claude 요금제 찾기',
  useChatgpt: 'ChatGPT 요금제 쓰기',
  useClaude: 'Claude 요금제 쓰기',
  useLocal: '이 컴퓨터의 {name} 쓰기',
  setUpLater: '나중에 설정',
  moreInSettings: '설정에서 더 보기',
  setupFailed: '설정하지 못했어요. 다시 시도하거나 설정을 열어 주세요.',
  crashTitle: '오류 보고서 보내기',
  crashDesc:
    '문제가 생기면 오류 내용, 코드에서 생긴 위치, 앱과 운영체제 버전을 보내요. 문서 내용, 채팅 글, 프롬프트는 절대 보내지 않아요. 파일 경로, 사용자 이름, 이메일 주소는 먼저 지워요.',
  crashShort: '오류 정보만 보내요. 문서, 채팅, 프롬프트는 보내지 않아요.',
  welcomeTitle: ['당신의 오피스,', '에이전트가 함께 맡습니다.'],
  welcomeSubtitle: '상상만 하세요. 에이전트가 만들어 드려요.',
  welcomeExamples: '이런 걸 부탁해 보세요',
  startTitle: '시작할 준비',
  startSubtitle: '편집기는 무료 오픈소스예요. 쓰던 AI를 연결하거나, 없이 써도 돼요.',
}

/** en and ko are written; the other languages show English until the release translation pass */
export const FIRST_RUN_STRINGS: Record<Lang, FirstRunStrings> = {
  zh: en,
  en,
  ja: en,
  ko,
  fr: en,
  de: en,
  es: en,
  th: en,
  id: en,
  ru: en,
  ar: en,
  pt: en,
  it: en,
  pl: en,
  cs: en,
  nl: en,
  ms: en,
  he: en,
  hi: en,
  'zh-TW': en,
  vi: en,
  tr: en,
  hu: en,
}
