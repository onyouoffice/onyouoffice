import type { zh } from './zh'

export const it = {
  editMessage: 'Modifica la domanda',
  editSend: 'Invia',
  editCancel: 'Annulla',
  editHint: 'Invio per inviare · Esc per annullare',
  versions: 'Versioni di questa domanda',
  versionPrev: 'Versione precedente',
  versionNext: 'Versione successiva',
  threadRename: 'Rinomina',
  threadRenameLabel: 'Rinomina “{label}”',
  threadNameInput: 'Nome della conversazione',
  toolRename: 'Ridenominazione del documento',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
