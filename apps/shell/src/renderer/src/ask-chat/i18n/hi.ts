import type { zh } from './zh'

export const hi = {
  editMessage: 'प्रश्न संपादित करें',
  editSend: 'भेजें',
  editCancel: 'रद्द करें',
  editHint: 'भेजने के लिए Enter · रद्द करने के लिए Esc',
  versions: 'इस प्रश्न के संस्करण',
  versionPrev: 'पिछला संस्करण',
  versionNext: 'अगला संस्करण',
  threadRename: 'नाम बदलें',
  threadRenameLabel: '“{label}” का नाम बदलें',
  threadNameInput: 'बातचीत का नाम',
  toolRename: 'दस्तावेज़ का नाम बदला जा रहा है',
  compacted: 'Earlier messages summarized so we can keep going.',
  otherDocuments: "This chat's other documents:",
  docsKept: 'Changes already made to documents stay.',
  missingDocument: "Can't find this chat's document: {name}",
} satisfies Record<keyof typeof zh, string>
