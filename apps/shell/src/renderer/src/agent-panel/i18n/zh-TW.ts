import type { zh } from './zh'

export const zhTW = {
  title: '代理程式',
  toggle: '代理程式面板',
  close: '關閉代理程式面板',
  agentClaude: 'Claude 代理程式',
  agentCodex: 'Codex 代理程式',
  agentLabel: '代理程式',
  chooseFolder: '選擇資料夾…',
  changeFolder: '更換資料夾',
  noFolder: '請選擇代理程式工作的資料夾。',
  intro:
    '{agent}會以你自己的登入在這台電腦上執行，並在此資料夾中工作。執行指令或修改檔案前會先詢問你。',
  introCodex:
    '{agent}會以你自己的登入在這台電腦上執行，並在此資料夾中工作。它可以直接修改此資料夾中的檔案，執行非唯讀指令前會先詢問你。',
  placeholder: '告訴代理程式要對這個資料夾裡的檔案做什麼',
  send: '傳送',
  stop: '停止',
  newChat: '新對話',
  starting: '正在啟動代理程式…',
  working: '處理中…',
  permissionAsk: '代理程式請求許可',
  allowOnce: '允許一次',
  deny: '拒絕',
  allowed: '已允許',
  denied: '已拒絕',
  dropped: '未回應：本輪已結束',
  toolRunning: '執行中',
  toolDone: '完成',
  toolFailed: '失敗',
  stopped: '已停止。',
  ended: '代理程式已停止。下一則訊息會開始新的對話。',
  editsNote:
    '檔案已變更。沒有未儲存變更的 Markdown 和 HTML 分頁會自動重新整理；其他文件重新開啟後即可看到變更，請勿用已開啟的舊副本覆寫儲存。',
} satisfies Record<keyof typeof zh, string>
