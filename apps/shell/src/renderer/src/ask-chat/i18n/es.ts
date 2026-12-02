import type { zh } from './zh'

export const es = {
  editMessage: 'Editar pregunta',
  editSend: 'Enviar',
  editCancel: 'Cancelar',
  editHint: 'Intro para enviar · Esc para cancelar',
  versions: 'Versiones de esta pregunta',
  versionPrev: 'Versión anterior',
  versionNext: 'Versión siguiente',
  threadRename: 'Cambiar nombre',
  threadRenameLabel: 'Cambiar el nombre de «{label}»',
  threadNameInput: 'Nombre de la conversación',
  toolRename: 'Cambiando el nombre del documento',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
