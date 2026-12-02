import type { zh } from './zh'

export const pt = {
  editMessage: 'Editar pergunta',
  editSend: 'Enviar',
  editCancel: 'Cancelar',
  editHint: 'Enter para enviar · Esc para cancelar',
  versions: 'Versões desta pergunta',
  versionPrev: 'Versão anterior',
  versionNext: 'Próxima versão',
  threadRename: 'Renomear',
  threadRenameLabel: 'Renomear “{label}”',
  threadNameInput: 'Nome da conversa',
  toolRename: 'Renomeando o documento',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
