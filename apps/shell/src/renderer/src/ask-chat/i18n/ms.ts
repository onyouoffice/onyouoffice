import type { zh } from './zh'

export const ms = {
  editMessage: 'Edit soalan',
  editSend: 'Hantar',
  editCancel: 'Batal',
  editHint: 'Enter untuk menghantar · Esc untuk membatalkan',
  versions: 'Versi soalan ini',
  versionPrev: 'Versi sebelumnya',
  versionNext: 'Versi seterusnya',
  threadRename: 'Namakan semula',
  threadRenameLabel: 'Namakan semula “{label}”',
  threadNameInput: 'Nama perbualan',
  toolRename: 'Menamakan semula dokumen',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
