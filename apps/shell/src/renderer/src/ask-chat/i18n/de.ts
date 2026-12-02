import type { zh } from './zh'

export const de = {
  editMessage: 'Frage bearbeiten',
  editSend: 'Senden',
  editCancel: 'Abbrechen',
  editHint: 'Enter zum Senden · Esc zum Abbrechen',
  versions: 'Versionen dieser Frage',
  versionPrev: 'Vorherige Version',
  versionNext: 'Nächste Version',
  threadRename: 'Umbenennen',
  threadRenameLabel: '„{label}“ umbenennen',
  threadNameInput: 'Name der Unterhaltung',
  toolRename: 'Dokument wird umbenannt',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
