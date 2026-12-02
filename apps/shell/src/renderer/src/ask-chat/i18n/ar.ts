import type { zh } from './zh'

export const ar = {
  editMessage: 'تعديل السؤال',
  editSend: 'إرسال',
  editCancel: 'إلغاء',
  editHint: 'Enter للإرسال · Esc للإلغاء',
  versions: 'إصدارات هذا السؤال',
  versionPrev: 'الإصدار السابق',
  versionNext: 'الإصدار التالي',
  threadRename: 'إعادة تسمية',
  threadRenameLabel: 'إعادة تسمية "{label}"',
  threadNameInput: 'اسم المحادثة',
  toolRename: 'جارٍ إعادة تسمية المستند',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
