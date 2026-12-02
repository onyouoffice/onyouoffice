import type { zh } from './zh'

export const pl = {
  editMessage: 'Edytuj pytanie',
  editSend: 'Wyślij',
  editCancel: 'Anuluj',
  editHint: 'Enter, aby wysłać · Esc, aby anulować',
  versions: 'Wersje tego pytania',
  versionPrev: 'Poprzednia wersja',
  versionNext: 'Następna wersja',
  threadRename: 'Zmień nazwę',
  threadRenameLabel: 'Zmień nazwę „{label}”',
  threadNameInput: 'Nazwa rozmowy',
  toolRename: 'Zmienianie nazwy dokumentu',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
