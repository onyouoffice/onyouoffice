import type { zh } from './zh'

export const he = {
  editMessage: 'עריכת השאלה',
  editSend: 'שליחה',
  editCancel: 'ביטול',
  editHint: 'Enter לשליחה · Esc לביטול',
  versions: 'גרסאות של השאלה',
  versionPrev: 'הגרסה הקודמת',
  versionNext: 'הגרסה הבאה',
  threadRename: 'שינוי שם',
  threadRenameLabel: 'שינוי השם של "{label}"',
  threadNameInput: 'שם השיחה',
  toolRename: 'משנה את שם המסמך',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
