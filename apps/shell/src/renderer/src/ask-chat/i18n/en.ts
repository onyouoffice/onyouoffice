import type { zh } from './zh'

export const en = {
  editMessage: 'Edit question',
  editSend: 'Send',
  editCancel: 'Cancel',
  editHint: 'Enter to send · Esc to cancel',
  versions: 'Versions of this question',
  versionPrev: 'Previous version',
  versionNext: 'Next version',
  threadRename: 'Rename',
  threadRenameLabel: 'Rename “{label}”',
  threadNameInput: 'Conversation name',
  toolRename: 'Renaming document',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
