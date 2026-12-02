import type { zh } from './zh'

export const hu = {
  editMessage: 'Kérdés szerkesztése',
  editSend: 'Küldés',
  editCancel: 'Mégse',
  editHint: 'Enter: küldés · Esc: mégse',
  versions: 'A kérdés változatai',
  versionPrev: 'Előző változat',
  versionNext: 'Következő változat',
  threadRename: 'Átnevezés',
  threadRenameLabel: '„{label}” átnevezése',
  threadNameInput: 'A beszélgetés neve',
  toolRename: 'A dokumentum átnevezése',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
