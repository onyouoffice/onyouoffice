/**
 * Ask chat additions (edit and versions, thread names, document rename), zh:
 * defines the key set every other locale shard must match.
 */
export const zh = {
  editMessage: '编辑问题',
  editSend: '发送',
  editCancel: '取消',
  editHint: 'Enter 发送 · Esc 取消',
  versions: '此问题的版本',
  versionPrev: '上一个版本',
  versionNext: '下一个版本',
  threadRename: '重命名',
  /** `{label}` is the conversation's current name */
  threadRenameLabel: '重命名“{label}”',
  threadNameInput: '对话名称',
  /** activity chip while the chat renames an open document */
  toolRename: '正在重命名文档',
  /** divider in the transcript where earlier turns were folded into a summary */
  compacted: '为了继续，前面的消息已整理成摘要。',
  /** after reopening a past conversation: its documents left closed, each name opens one */
  otherDocuments: '此对话的其他文档：',
  /** a remembered document of the conversation is gone; {name} is its file name */
  docsKept: '已对文档做的更改会保留。',
  missingDocument: '找不到此对话的文档：{name}',
  /** the work-steps line above an answer, its copy button, the jump button, the queued follow-up */
  phaseThinking: '思考中',
  phaseTool: '正在使用工具',
  phaseResponding: '正在写回答',
  workedSteps: '已完成 · {n} 步',
  workedStep: '已完成 · 1 步',
  copyReply: '复制',
  copied: '已复制',
  jumpToBottom: '跳到最新',
  queuedNext: '下一条',
}
