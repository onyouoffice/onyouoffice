import type { zh } from './zh'

export const id = {
  editMessage: 'Edit pertanyaan',
  editSend: 'Kirim',
  editCancel: 'Batal',
  editHint: 'Enter untuk mengirim · Esc untuk membatalkan',
  versions: 'Versi pertanyaan ini',
  versionPrev: 'Versi sebelumnya',
  versionNext: 'Versi berikutnya',
  threadRename: 'Ganti nama',
  threadRenameLabel: 'Ganti nama “{label}”',
  threadNameInput: 'Nama percakapan',
  toolRename: 'Mengganti nama dokumen',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
