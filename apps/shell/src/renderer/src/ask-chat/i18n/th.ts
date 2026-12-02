import type { zh } from './zh'

export const th = {
  editMessage: 'แก้ไขคำถาม',
  editSend: 'ส่ง',
  editCancel: 'ยกเลิก',
  editHint: 'Enter เพื่อส่ง · Esc เพื่อยกเลิก',
  versions: 'เวอร์ชันของคำถามนี้',
  versionPrev: 'เวอร์ชันก่อนหน้า',
  versionNext: 'เวอร์ชันถัดไป',
  threadRename: 'เปลี่ยนชื่อ',
  threadRenameLabel: 'เปลี่ยนชื่อ “{label}”',
  threadNameInput: 'ชื่อการสนทนา',
  toolRename: 'กำลังเปลี่ยนชื่อเอกสาร',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
