import type { zh } from './zh'

export const tr = {
  title: 'Ajan',
  toggle: 'Ajan paneli',
  close: 'Ajan panelini kapat',
  agentCodex: 'Codex ajanı',
  chooseFolder: 'Klasör seç…',
  changeFolder: 'Klasörü değiştir',
  noFolder: 'Ajanın çalışacağı klasörü seçin.',
  introCodex:
    '{agent} bu bilgisayarda kendi oturum açma bilgilerinizle çalışır ve bu klasörde iş yapar. Bu klasördeki dosyaları değiştirebilir; salt okunur olmayan komutları çalıştırmadan önce sorar.',
  placeholder: 'Ajandan bu klasördeki dosyalar üzerinde çalışmasını isteyin',
  send: 'Gönder',
  stop: 'Durdur',
  newChat: 'Yeni konuşma',
  starting: 'Ajan başlatılıyor…',
  working: 'Çalışıyor…',
  permissionAsk: 'Ajan izin istiyor',
  allowOnce: 'Bir kez izin ver',
  deny: 'Reddet',
  allowed: 'İzin verildi',
  denied: 'Reddedildi',
  dropped: 'Yanıtlanmadı: tur sona erdi',
  toolRunning: 'Çalışıyor',
  toolDone: 'Tamamlandı',
  toolFailed: 'Başarısız',
  stopped: 'Durduruldu.',
  ended: 'Ajan durdu. Bir sonraki mesajınız yeni bir konuşma başlatır.',
  editsNote:
    'Dosyalar değişti. Kaydedilmemiş değişikliği olmayan Markdown ve HTML sekmeleri kendiliğinden yenilenir; değişiklikleri görmek için diğer belgeleri yeniden açın ve açık bir kopyayı bunların üzerine kaydetmeyin.',
} satisfies Record<keyof typeof zh, string>
