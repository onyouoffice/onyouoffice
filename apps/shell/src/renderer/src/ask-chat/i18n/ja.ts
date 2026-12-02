import type { zh } from './zh'

export const ja = {
  editMessage: '質問を編集',
  editSend: '送信',
  editCancel: 'キャンセル',
  editHint: 'Enter で送信 · Esc でキャンセル',
  versions: 'この質問のバージョン',
  versionPrev: '前のバージョン',
  versionNext: '次のバージョン',
  threadRename: '名前を変更',
  threadRenameLabel: '「{label}」の名前を変更',
  threadNameInput: '会話の名前',
  toolRename: '文書の名前を変更中',
  compacted: '続けられるように、前のメッセージを要約しました。',
  otherDocuments: "This chat's other documents:",
  docsKept: 'ドキュメントにすでに加えた変更はそのまま残ります。',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
