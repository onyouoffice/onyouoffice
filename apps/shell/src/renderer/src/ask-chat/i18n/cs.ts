import type { zh } from './zh'

export const cs = {
  editMessage: 'Upravit otázku',
  editSend: 'Odeslat',
  editCancel: 'Zrušit',
  editHint: 'Enter odešle · Esc zruší',
  versions: 'Verze této otázky',
  versionPrev: 'Předchozí verze',
  versionNext: 'Další verze',
  threadRename: 'Přejmenovat',
  threadRenameLabel: 'Přejmenovat „{label}“',
  threadNameInput: 'Název konverzace',
  toolRename: 'Přejmenování dokumentu',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
