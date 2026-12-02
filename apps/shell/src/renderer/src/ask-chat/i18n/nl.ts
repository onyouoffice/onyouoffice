import type { zh } from './zh'

export const nl = {
  editMessage: 'Vraag bewerken',
  editSend: 'Verzenden',
  editCancel: 'Annuleren',
  editHint: 'Enter om te verzenden · Esc om te annuleren',
  versions: 'Versies van deze vraag',
  versionPrev: 'Vorige versie',
  versionNext: 'Volgende versie',
  threadRename: 'Naam wijzigen',
  threadRenameLabel: 'Naam van ‘{label}’ wijzigen',
  threadNameInput: 'Naam van het gesprek',
  toolRename: 'Naam van document wijzigen',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
