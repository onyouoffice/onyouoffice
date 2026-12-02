import type { zh } from './zh'

export const tr = {
  editMessage: 'Soruyu düzenle',
  editSend: 'Gönder',
  editCancel: 'İptal',
  editHint: 'Göndermek için Enter · İptal için Esc',
  versions: 'Bu sorunun sürümleri',
  versionPrev: 'Önceki sürüm',
  versionNext: 'Sonraki sürüm',
  threadRename: 'Yeniden adlandır',
  threadRenameLabel: '“{label}” adını değiştir',
  threadNameInput: 'Sohbet adı',
  toolRename: 'Belge yeniden adlandırılıyor',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
