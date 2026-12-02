import type { zh } from './zh'

export const ja = {
  title: 'エージェント',
  toggle: 'エージェントパネル',
  close: 'エージェントパネルを閉じる',
  agentClaude: 'Claude エージェント',
  agentCodex: 'Codex エージェント',
  agentLabel: 'エージェント',
  chooseFolder: 'フォルダーを選択…',
  changeFolder: 'フォルダーを変更',
  noFolder: 'エージェントが作業するフォルダーを選んでください。',
  intro:
    '{agent}はこのコンピューター上で、あなた自身のサインインで動き、このフォルダーで作業します。コマンドの実行やファイルの変更の前に確認します。',
  introCodex:
    '{agent}はこのコンピューター上で、あなた自身のサインインで動き、このフォルダーで作業します。このフォルダーのファイルは確認なしで変更でき、読み取り専用でないコマンドは実行前に確認します。',
  placeholder: 'このフォルダーのファイルでしてほしいことを入力',
  send: '送信',
  stop: '停止',
  newChat: '新しいチャット',
  starting: 'エージェントを起動しています…',
  working: '作業中…',
  permissionAsk: 'エージェントが許可を求めています',
  allowOnce: '今回だけ許可',
  deny: '拒否',
  allowed: '許可しました',
  denied: '拒否しました',
  dropped: '未回答: ターンが終了しました',
  toolRunning: '実行中',
  toolDone: '完了',
  toolFailed: '失敗',
  stopped: '停止しました。',
  ended: 'エージェントが停止しました。次のメッセージから新しい会話になります。',
  editsNote:
    'ファイルが変更されました。未保存の変更がない Markdown と HTML のタブは自動で更新されます。その他の文書は開き直すと変更が表示されます。開いていたコピーで上書き保存しないでください。',
} satisfies Record<keyof typeof zh, string>
