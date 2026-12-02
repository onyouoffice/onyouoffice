import type { zh } from './zh'

export const fr = {
  editMessage: 'Modifier la question',
  editSend: 'Envoyer',
  editCancel: 'Annuler',
  editHint: 'Entrée pour envoyer · Échap pour annuler',
  versions: 'Versions de cette question',
  versionPrev: 'Version précédente',
  versionNext: 'Version suivante',
  threadRename: 'Renommer',
  threadRenameLabel: 'Renommer « {label} »',
  threadNameInput: 'Nom de la conversation',
  toolRename: 'Renommage du document',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
