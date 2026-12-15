import { getLang } from './locale'

const en = {
  clarify: 'No changes made. Which cells and style should I use? For example, “Make B2:B4 bold”.',
  mismatch:
    'No changes were made because the model interpreted the edit differently. Retry to use the full spreadsheet agent.',
  stale: 'The sheet changed during the request. No edits were applied. Check the target cells.',
  review: 'Changes were made but could not be verified. Review the affected cells before saving.',
}

const ko = {
  clarify:
    '변경하지 않았습니다. 어느 범위에 어떤 서식을 적용할까요? 예를 들어 “B2:B4를 굵게 해 줘”처럼 알려 주세요.',
  mismatch:
    'AI가 해석한 값이나 범위가 요청과 달라 수정하지 않았습니다. 다시 요청하면 일반 편집 방식으로 처리합니다.',
  stale: '작업 중 시트가 변경되어 수정하지 않았습니다. 대상 셀을 확인해 주세요.',
  review:
    '변경 사항이 있지만 요청과 일치하는지 확인하지 못했습니다. 저장하기 전에 변경 내용을 검토해 주세요.',
}

export function directEditMessages() {
  return getLang() === 'ko' ? ko : en
}
