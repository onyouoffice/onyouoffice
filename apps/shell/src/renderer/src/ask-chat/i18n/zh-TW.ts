import type { zh } from './zh'

export const zhTW = {
  editMessage: '編輯問題',
  editSend: '傳送',
  editCancel: '取消',
  editHint: 'Enter 傳送 · Esc 取消',
  versions: '此問題的版本',
  versionPrev: '上一個版本',
  versionNext: '下一個版本',
  threadRename: '重新命名',
  threadRenameLabel: '重新命名「{label}」',
  threadNameInput: '對話名稱',
  toolRename: '正在重新命名文件',
  compacted: '為了繼續，前面的訊息已整理成摘要。',
  otherDocuments: "This chat's other documents:",
  docsKept: '已對文件做的變更會保留。',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
