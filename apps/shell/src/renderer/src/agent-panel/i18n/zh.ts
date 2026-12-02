/**
 * Agent panel strings, zh: defines the key set every other locale shard must match.
 * `{agent}` is replaced with the agent name.
 */
export const zh = {
  title: '智能体',
  toggle: '智能体面板',
  close: '关闭智能体面板',
  agentClaude: 'Claude 智能体',
  agentCodex: 'Codex 智能体',
  agentLabel: '智能体',
  chooseFolder: '选择文件夹…',
  changeFolder: '更换文件夹',
  noFolder: '请选择智能体工作的文件夹。',
  /** Claude agent: permission mode asks before edits and commands */
  intro:
    '{agent}在这台电脑上用你自己的登录运行，并在此文件夹中工作。运行命令或修改文件前会先询问你。',
  /** Codex agent: workspace-write sandbox edits the folder without asking */
  introCodex:
    '{agent}在这台电脑上用你自己的登录运行，并在此文件夹中工作。它可以直接修改此文件夹中的文件，运行非只读命令前会先询问你。',
  placeholder: '告诉智能体要对这个文件夹里的文件做什么',
  send: '发送',
  stop: '停止',
  newChat: '新对话',
  starting: '正在启动智能体…',
  working: '正在处理…',
  permissionAsk: '智能体请求许可',
  allowOnce: '允许一次',
  deny: '拒绝',
  allowed: '已允许',
  denied: '已拒绝',
  dropped: '未回应：本轮已结束',
  toolRunning: '运行中',
  toolDone: '完成',
  toolFailed: '失败',
  stopped: '已停止。',
  ended: '智能体已停止。下一条消息会开始新的对话。',
  editsNote:
    '文件已更改。没有未保存更改的 Markdown 和 HTML 标签页会自动刷新；其他文档重新打开后即可看到更改，请勿用已打开的旧副本覆盖保存。',
}
