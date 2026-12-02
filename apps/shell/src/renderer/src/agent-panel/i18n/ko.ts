import type { zh } from './zh'

export const ko = {
  title: '에이전트',
  toggle: '에이전트 패널',
  close: '에이전트 패널 닫기',
  agentClaude: 'Claude 에이전트',
  agentCodex: 'Codex 에이전트',
  agentLabel: '에이전트',
  chooseFolder: '폴더 선택…',
  changeFolder: '폴더 바꾸기',
  noFolder: '에이전트가 작업할 폴더를 선택하세요.',
  intro:
    '{agent}는 이 컴퓨터에서 내 로그인으로 실행되고 이 폴더에서 작업합니다. 명령을 실행하거나 파일을 바꾸기 전에 먼저 묻습니다.',
  introCodex:
    '{agent}는 이 컴퓨터에서 내 로그인으로 실행되고 이 폴더에서 작업합니다. 이 폴더의 파일은 바로 바꿀 수 있고, 읽기 전용이 아닌 명령은 실행하기 전에 먼저 묻습니다.',
  placeholder: '이 폴더의 파일로 할 일을 에이전트에게 요청하세요',
  send: '보내기',
  stop: '중지',
  newChat: '새 대화',
  starting: '에이전트를 시작하는 중…',
  working: '작업 중…',
  permissionAsk: '에이전트가 허락을 구합니다',
  allowOnce: '이번만 허용',
  deny: '거부',
  allowed: '허용함',
  denied: '거부함',
  dropped: '응답하지 않음: 작업이 끝났습니다',
  toolRunning: '실행 중',
  toolDone: '완료',
  toolFailed: '실패',
  stopped: '중지했습니다.',
  ended: '에이전트가 멈췄습니다. 다음 메시지부터 새 대화가 시작됩니다.',
  editsNote:
    '파일이 바뀌었습니다. 저장하지 않은 변경이 없는 Markdown과 HTML 탭은 자동으로 새로 고쳐집니다. 다른 문서는 다시 열면 바뀐 내용이 보이며, 열려 있던 사본을 그 위에 저장하지 않도록 주의하세요.',
} satisfies Record<keyof typeof zh, string>
