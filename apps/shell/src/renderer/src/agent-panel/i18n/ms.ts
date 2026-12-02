import type { zh } from './zh'

export const ms = {
  title: 'Ejen',
  toggle: 'Panel ejen',
  close: 'Tutup panel ejen',
  agentClaude: 'Ejen Claude',
  agentCodex: 'Ejen Codex',
  agentLabel: 'Ejen',
  chooseFolder: 'Pilih folder…',
  changeFolder: 'Tukar folder',
  noFolder: 'Pilih folder tempat ejen bekerja.',
  intro:
    '{agent} berjalan pada komputer ini dengan log masuk anda sendiri dan bekerja dalam folder ini. Ejen akan bertanya dahulu sebelum menjalankan arahan atau mengubah fail.',
  introCodex:
    '{agent} berjalan pada komputer ini dengan log masuk anda sendiri dan bekerja dalam folder ini. Ejen boleh mengubah fail dalam folder ini dan akan bertanya dahulu sebelum menjalankan arahan yang bukan baca sahaja.',
  placeholder: 'Minta ejen membuat kerja pada fail dalam folder ini',
  send: 'Hantar',
  stop: 'Henti',
  newChat: 'Perbualan baharu',
  starting: 'Memulakan ejen…',
  working: 'Sedang bekerja…',
  permissionAsk: 'Ejen meminta kebenaran',
  allowOnce: 'Benarkan sekali',
  deny: 'Tolak',
  allowed: 'Dibenarkan',
  denied: 'Ditolak',
  dropped: 'Tidak dijawab: giliran telah tamat',
  toolRunning: 'Sedang berjalan',
  toolDone: 'Selesai',
  toolFailed: 'Gagal',
  stopped: 'Dihentikan.',
  ended: 'Ejen telah berhenti. Mesej anda yang seterusnya akan memulakan perbualan baharu.',
  editsNote:
    'Fail telah diubah. Tab Markdown dan HTML tanpa perubahan yang belum disimpan akan dimuat semula dengan sendirinya; buka semula dokumen lain untuk melihat perubahan, dan elakkan menyimpan salinan yang terbuka di atasnya.',
} satisfies Record<keyof typeof zh, string>
