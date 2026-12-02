import type { zh } from './zh'

export const ru = {
  editMessage: 'Изменить вопрос',
  editSend: 'Отправить',
  editCancel: 'Отмена',
  editHint: 'Enter — отправить · Esc — отменить',
  versions: 'Версии этого вопроса',
  versionPrev: 'Предыдущая версия',
  versionNext: 'Следующая версия',
  threadRename: 'Переименовать',
  threadRenameLabel: 'Переименовать «{label}»',
  threadNameInput: 'Название беседы',
  toolRename: 'Переименование документа',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
