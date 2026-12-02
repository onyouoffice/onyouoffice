import type { zh } from './zh'

export const vi = {
  editMessage: 'Sửa câu hỏi',
  editSend: 'Gửi',
  editCancel: 'Hủy',
  editHint: 'Enter để gửi · Esc để hủy',
  versions: 'Các phiên bản của câu hỏi này',
  versionPrev: 'Phiên bản trước',
  versionNext: 'Phiên bản sau',
  threadRename: 'Đổi tên',
  threadRenameLabel: 'Đổi tên “{label}”',
  threadNameInput: 'Tên cuộc trò chuyện',
  toolRename: 'Đang đổi tên tài liệu',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
