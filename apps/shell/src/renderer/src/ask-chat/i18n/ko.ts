import type { zh } from './zh'

export const ko = {
  editMessage: '질문 편집',
  editSend: '보내기',
  editCancel: '취소',
  editHint: 'Enter로 보내기 · Esc로 취소',
  versions: '이 질문의 버전',
  versionPrev: '이전 버전',
  versionNext: '다음 버전',
  threadRename: '이름 바꾸기',
  threadRenameLabel: '“{label}” 이름 바꾸기',
  threadNameInput: '대화 이름',
  toolRename: '문서 이름 바꾸는 중',
  compacted: '이어서 일하려고 앞부분을 요약했어요.',
  otherDocuments: '이 대화의 다른 문서:',
  docsKept: '문서에 이미 한 변경은 그대로 남아요.',
  missingDocument: '이 대화의 문서를 찾을 수 없습니다: {name}',
} satisfies Record<keyof typeof zh, string>
