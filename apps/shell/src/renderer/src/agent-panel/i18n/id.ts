import type { zh } from './zh'

export const id = {
  title: 'Agen',
  toggle: 'Panel agen',
  close: 'Tutup panel agen',
  agentClaude: 'Agen Claude',
  agentCodex: 'Agen Codex',
  agentLabel: 'Agen',
  chooseFolder: 'Pilih folder…',
  changeFolder: 'Ganti folder',
  noFolder: 'Pilih folder tempat agen bekerja.',
  intro:
    '{agent} berjalan di komputer ini dengan akun masuk Anda sendiri dan bekerja di folder ini. Agen akan bertanya sebelum menjalankan perintah atau mengubah file.',
  introCodex:
    '{agent} berjalan di komputer ini dengan akun masuk Anda sendiri dan bekerja di folder ini. Agen dapat mengubah file di folder ini dan akan bertanya sebelum menjalankan perintah yang bukan hanya-baca.',
  placeholder: 'Minta agen mengerjakan file di folder ini',
  send: 'Kirim',
  stop: 'Hentikan',
  newChat: 'Percakapan baru',
  starting: 'Memulai agen…',
  working: 'Sedang bekerja…',
  permissionAsk: 'Agen meminta izin',
  allowOnce: 'Izinkan sekali',
  deny: 'Tolak',
  allowed: 'Diizinkan',
  denied: 'Ditolak',
  dropped: 'Tidak dijawab: giliran telah berakhir',
  toolRunning: 'Berjalan',
  toolDone: 'Selesai',
  toolFailed: 'Gagal',
  stopped: 'Dihentikan.',
  ended: 'Agen berhenti. Pesan Anda berikutnya akan memulai percakapan baru.',
  editsNote:
    'File telah diubah. Tab Markdown dan HTML tanpa perubahan yang belum disimpan akan diperbarui sendiri; buka ulang dokumen lain untuk melihat perubahannya, dan jangan menyimpan salinan yang terbuka di atasnya.',
} satisfies Record<keyof typeof zh, string>
