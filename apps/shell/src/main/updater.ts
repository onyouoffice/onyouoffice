import { PRODUCT_REPO_SLUG } from '@genoffice/i18n'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { app, autoUpdater as nativeUpdater, dialog, shell } from 'electron'
import type { BrowserWindow } from 'electron'
import { autoUpdater, CancellationToken } from 'electron-updater'
import { installResumeDownload } from './update-resume'
import { macCanSelfUpdate } from './mac-self-update'
import type { UpdateInfo } from 'electron-updater'
import { createI18n, getUiLang, htmlLang } from '@genoffice/i18n'
import type {
  UpdateChannel,
  UpdatePhase,
  UpdateUiState,
  UpdateUiStrings,
} from '../shared/update-api'
import {
  clearUpdateState,
  closeUpdateWindow,
  isUpdateWindowOpen,
  prepareUpdate,
  pushUpdateState,
  setUpdateParentWindow,
  showUpdateWindow,
} from './update-window'

/**
 * Full-package auto-update from the public Onyou Office GitHub releases.
 * The builder writes the same provider to app-update.yml. The runtime pins
 * the owner and repository before enabling update checks.
 *
 * Background updates install on quit. Manual checks use the update card.
 * Windows updates through the NSIS installer (latest.yml); macOS
 * through the zip target (latest-mac.yml); Linux through latest-linux.yml,
 * which carries the AppImage and the deb. On Linux, AppImage runs self-update
 * in place (electron-updater replaces the .AppImage file, no root needed) and
 * deb installs self-update through electron-updater's DebUpdater, which reads
 * the baked resources/package-type file and installs the package behind a
 * pkexec prompt. That install is offered on the card's explicit "Restart to
 * install" button only — see `autoInstallOnAppQuit` below.
 *
 * Dev preview: GENOFFICE_FAKE_UPDATE=<version> in an unpacked run opens the
 * window with a simulated download so the UI can be exercised end to end.
 */

const tUpd = createI18n({
  zh: {
    updTitle: '软件更新',
    updHeadline: '发现新版本',
    updDesc: '新版本包含性能改进与问题修复，建议立即更新。',
    updDownload: '立即更新',
    updLater: '最小化',
    updInstall: '立即重启安装',
    updDownloading: '正在下载更新…',
    updFailed: '更新下载失败，请检查网络后重试。',
    updRetry: '重试',
    updManual: '自动更新失败，请从下载页面获取最新版本并手动安装。',
    updManualUnsigned: '此版本需要手动更新。请下载新版本并覆盖安装，文档和设置会保留。',
    updUpToDate: '已是最新版本（{version}）。',
    updCheckFailed: '无法检查更新，请检查网络后重试。',
    updOpenDownload: '前往下载页面',
  },
  en: {
    updTitle: 'Software Update',
    updHeadline: 'A new version is available',
    updDesc:
      'This update includes performance improvements and bug fixes. We recommend updating now.',
    updDownload: 'Update Now',
    updLater: 'Minimize',
    updInstall: 'Restart & Install',
    updDownloading: 'Downloading update…',
    updFailed: 'Update download failed. Check your network and try again.',
    updRetry: 'Retry',
    updManual:
      'Automatic update failed. Please get the latest version from the download page and install it manually.',
    updManualUnsigned:
      "This version can't install updates by itself. Download the new version and install it over this one. Your documents and settings stay as they are.",
    updUpToDate: "You're up to date (version {version}).",
    updCheckFailed: "Couldn't check for updates. Check your network and try again.",
    updOpenDownload: 'Open Download Page',
  },
  vi: {
    updTitle: 'Cập nhật phần mềm',
    updHeadline: 'Đã có phiên bản mới',
    updDesc:
      'Bản cập nhật này bao gồm các cải tiến hiệu suất và sửa lỗi. Chúng tôi khuyên bạn nên cập nhật ngay bây giờ.',
    updDownload: 'Cập nhật ngay',
    updLater: 'Thu nhỏ',
    updInstall: 'Khởi động lại & Cài đặt',
    updDownloading: 'Đang tải xuống bản cập nhật…',
    updFailed: 'Tải xuống bản cập nhật thất bại. Kiểm tra mạng của bạn và thử lại.',
    updRetry: 'Thử lại',
    updManual:
      'Cập nhật tự động thất bại. Vui lòng lấy phiên bản mới nhất từ trang tải xuống và cài đặt thủ công.',
    updManualUnsigned:
      'Phiên bản này cần được cập nhật thủ công. Hãy tải và cài đặt phiên bản mới thay cho phiên bản hiện tại. Tài liệu và cài đặt của bạn sẽ được giữ nguyên.',
    updUpToDate: 'Bạn đang sử dụng phiên bản mới nhất (phiên bản {version}).',
    updCheckFailed: 'Không thể kiểm tra bản cập nhật. Kiểm tra mạng của bạn và thử lại.',
    updOpenDownload: 'Mở trang tải xuống',
  },
  tr: {
    updTitle: 'Yazılım Güncellemesi',
    updHeadline: 'Yeni bir sürüm mevcut',
    updDesc:
      'Bu güncelleme performans iyileştirmeleri ve hata düzeltmeleri içerir. Şimdi güncellemenizi öneririz.',
    updDownload: 'Şimdi Güncelle',
    updLater: 'Simge Durumuna Küçült',
    updInstall: 'Yeniden Başlat ve Yükle',
    updDownloading: 'Güncelleme indiriliyor…',
    updFailed: 'Güncelleme indirilemedi. Ağ bağlantınızı kontrol edip yeniden deneyin.',
    updRetry: 'Yeniden Dene',
    updManual:
      'Otomatik güncelleme başarısız oldu. Lütfen en son sürümü indirme sayfasından alıp elle yükleyin.',
    updManualUnsigned:
      'Bu sürüm elle güncellenir. Yeni sürümü indirip mevcut sürümün üzerine yükleyin. Belgeleriniz ve ayarlarınız korunur.',
    updUpToDate: 'Güncel sürümü kullanıyorsunuz (sürüm {version}).',
    updCheckFailed: 'Güncellemeler denetlenemedi. Ağ bağlantınızı kontrol edip yeniden deneyin.',
    updOpenDownload: 'İndirme Sayfasını Aç',
  },
  hu: {
    updTitle: 'Szoftverfrissítés',
    updHeadline: 'Új verzió érhető el',
    updDesc:
      'Ez a frissítés teljesítményjavításokat és hibajavításokat tartalmaz. Javasoljuk, hogy most frissíts.',
    updDownload: 'Frissítés most',
    updLater: 'Minimalizálás',
    updInstall: 'Újraindítás és telepítés',
    updDownloading: 'Frissítés letöltése…',
    updFailed: 'Nem sikerült letölteni a frissítést. Ellenőrizd a hálózatot, és próbáld újra.',
    updRetry: 'Újra',
    updManual:
      'Az automatikus frissítés nem sikerült. Töltsd le a legújabb verziót a letöltési oldalról, és telepítsd kézzel.',
    updManualUnsigned:
      'Ezt a verziót kézzel kell frissíteni. Töltsd le az új verziót, és telepítsd a jelenlegi helyére. A dokumentumaid és a beállításaid megmaradnak.',
    updUpToDate: 'Naprakész vagy (verzió: {version}).',
    updCheckFailed:
      'Nem sikerült ellenőrizni a frissítéseket. Ellenőrizd a hálózatot, és próbáld újra.',
    updOpenDownload: 'Letöltési oldal megnyitása',
  },
  ja: {
    updTitle: 'ソフトウェアアップデート',
    updHeadline: '新しいバージョンがあります',
    updDesc:
      'このアップデートにはパフォーマンス改善とバグ修正が含まれます。今すぐの更新をおすすめします。',
    updDownload: '今すぐ更新',
    updLater: '最小化',
    updInstall: '再起動してインストール',
    updDownloading: 'アップデートをダウンロード中…',
    updFailed: 'ダウンロードに失敗しました。ネットワークを確認して再試行してください。',
    updRetry: '再試行',
    updManual:
      '自動更新に失敗しました。ダウンロードページから最新バージョンを取得して手動でインストールしてください。',
    updManualUnsigned:
      'このバージョンは手動で更新してください。新しいバージョンをダウンロードして上書きインストールしても、文書と設定は保持されます。',
    updUpToDate: '最新の状態です（バージョン {version}）。',
    updCheckFailed: '更新を確認できませんでした。ネットワークを確認して再試行してください。',
    updOpenDownload: 'ダウンロードページを開く',
  },
  ko: {
    updTitle: '소프트웨어 업데이트',
    updHeadline: '새 버전이 있습니다',
    updDesc:
      '이 업데이트에는 성능 개선과 버그 수정이 포함되어 있습니다. 지금 업데이트하는 것을 권장합니다.',
    updDownload: '지금 업데이트',
    updLater: '최소화',
    updInstall: '다시 시작 및 설치',
    updDownloading: '업데이트 다운로드 중…',
    updFailed: '업데이트 다운로드에 실패했습니다. 네트워크를 확인한 후 다시 시도하세요.',
    updRetry: '다시 시도',
    updManual:
      '자동 업데이트에 실패했습니다. 다운로드 페이지에서 최신 버전을 받아 직접 설치해 주세요.',
    updManualUnsigned:
      '이 버전은 직접 업데이트해야 합니다. 새 버전을 내려받아 기존 앱을 교체하세요. 문서와 설정은 그대로 유지됩니다.',
    updUpToDate: '최신 버전입니다 (버전 {version}).',
    updCheckFailed: '업데이트를 확인할 수 없습니다. 네트워크를 확인한 후 다시 시도하세요.',
    updOpenDownload: '다운로드 페이지 열기',
  },
  fr: {
    updTitle: 'Mise à jour logicielle',
    updHeadline: 'Une nouvelle version est disponible',
    updDesc:
      'Cette mise à jour apporte des améliorations de performances et des corrections de bogues. Nous vous recommandons de mettre à jour maintenant.',
    updDownload: 'Mettre à jour',
    updLater: 'Réduire',
    updInstall: 'Redémarrer et installer',
    updDownloading: 'Téléchargement de la mise à jour…',
    updFailed: 'Échec du téléchargement. Vérifiez votre réseau et réessayez.',
    updRetry: 'Réessayer',
    updManual:
      'La mise à jour automatique a échoué. Téléchargez la dernière version depuis la page de téléchargement et installez-la manuellement.',
    updManualUnsigned:
      'La mise à jour de cette version est manuelle. Téléchargez la nouvelle version et installez-la à la place de celle-ci. Vos documents et réglages seront conservés.',
    updUpToDate: 'Vous êtes à jour (version {version}).',
    updCheckFailed:
      'Impossible de rechercher les mises à jour. Vérifiez votre réseau et réessayez.',
    updOpenDownload: 'Ouvrir la page de téléchargement',
  },
  de: {
    updTitle: 'Softwareaktualisierung',
    updHeadline: 'Eine neue Version ist verfügbar',
    updDesc:
      'Dieses Update enthält Leistungsverbesserungen und Fehlerbehebungen. Wir empfehlen, jetzt zu aktualisieren.',
    updDownload: 'Jetzt aktualisieren',
    updLater: 'Minimieren',
    updInstall: 'Neu starten und installieren',
    updDownloading: 'Update wird heruntergeladen…',
    updFailed:
      'Download fehlgeschlagen. Prüfen Sie Ihre Netzwerkverbindung und versuchen Sie es erneut.',
    updRetry: 'Erneut versuchen',
    updManual:
      'Automatisches Update fehlgeschlagen. Laden Sie die neueste Version von der Download-Seite herunter und installieren Sie sie manuell.',
    updManualUnsigned:
      'Diese Version erfordert ein manuelles Update. Lade die neue Version herunter und installiere sie über die bisherige. Deine Dokumente und Einstellungen bleiben erhalten.',
    updUpToDate: 'Sie sind auf dem neuesten Stand (Version {version}).',
    updCheckFailed:
      'Updates konnten nicht geprüft werden. Prüfen Sie Ihre Netzwerkverbindung und versuchen Sie es erneut.',
    updOpenDownload: 'Download-Seite öffnen',
  },
  es: {
    updTitle: 'Actualización de software',
    updHeadline: 'Hay una nueva versión disponible',
    updDesc:
      'Esta actualización incluye mejoras de rendimiento y correcciones de errores. Recomendamos actualizar ahora.',
    updDownload: 'Actualizar ahora',
    updLater: 'Minimizar',
    updInstall: 'Reiniciar e instalar',
    updDownloading: 'Descargando la actualización…',
    updFailed: 'Error al descargar. Compruebe su red e inténtelo de nuevo.',
    updRetry: 'Reintentar',
    updManual:
      'La actualización automática falló. Descargue la última versión desde la página de descargas e instálela manualmente.',
    updManualUnsigned:
      'Esta versión requiere una actualización manual. Descarga la nueva versión e instálala sobre la actual. Se conservarán tus documentos y ajustes.',
    updUpToDate: 'Está actualizado (versión {version}).',
    updCheckFailed: 'No se pudo buscar actualizaciones. Compruebe su red e inténtelo de nuevo.',
    updOpenDownload: 'Abrir página de descargas',
  },
  th: {
    updTitle: 'อัปเดตซอฟต์แวร์',
    updHeadline: 'มีเวอร์ชันใหม่พร้อมใช้งาน',
    updDesc: 'การอัปเดตนี้มีการปรับปรุงประสิทธิภาพและแก้ไขข้อบกพร่อง แนะนำให้อัปเดตทันที',
    updDownload: 'อัปเดตเลย',
    updLater: 'ย่อเก็บ',
    updInstall: 'รีสตาร์ทและติดตั้ง',
    updDownloading: 'กำลังดาวน์โหลดอัปเดต…',
    updFailed: 'ดาวน์โหลดไม่สำเร็จ โปรดตรวจสอบเครือข่ายแล้วลองอีกครั้ง',
    updRetry: 'ลองอีกครั้ง',
    updManual:
      'การอัปเดตอัตโนมัติล้มเหลว โปรดดาวน์โหลดเวอร์ชันล่าสุดจากหน้าดาวน์โหลดแล้วติดตั้งด้วยตนเอง',
    updManualUnsigned:
      'เวอร์ชันนี้ต้องอัปเดตด้วยตนเอง ดาวน์โหลดเวอร์ชันใหม่แล้วติดตั้งทับเวอร์ชันเดิม เอกสารและการตั้งค่าจะยังคงอยู่',
    updUpToDate: 'คุณใช้เวอร์ชันล่าสุดแล้ว (เวอร์ชัน {version})',
    updCheckFailed: 'ไม่สามารถตรวจหาการอัปเดตได้ โปรดตรวจสอบเครือข่ายแล้วลองอีกครั้ง',
    updOpenDownload: 'เปิดหน้าดาวน์โหลด',
  },
  id: {
    updTitle: 'Pembaruan Perangkat Lunak',
    updHeadline: 'Versi baru tersedia',
    updDesc:
      'Pembaruan ini mencakup peningkatan kinerja dan perbaikan bug. Kami menyarankan untuk memperbarui sekarang.',
    updDownload: 'Perbarui Sekarang',
    updLater: 'Minimalkan',
    updInstall: 'Mulai Ulang & Pasang',
    updDownloading: 'Mengunduh pembaruan…',
    updFailed: 'Unduhan gagal. Periksa jaringan Anda dan coba lagi.',
    updRetry: 'Coba Lagi',
    updManual:
      'Pembaruan otomatis gagal. Silakan unduh versi terbaru dari halaman unduhan dan pasang secara manual.',
    updManualUnsigned:
      'Versi ini perlu diperbarui secara manual. Unduh versi baru dan pasang untuk menggantikan versi saat ini. Dokumen dan pengaturan Anda tetap tersimpan.',
    updUpToDate: 'Sudah versi terbaru (versi {version}).',
    updCheckFailed: 'Tidak dapat memeriksa pembaruan. Periksa jaringan Anda dan coba lagi.',
    updOpenDownload: 'Buka Halaman Unduhan',
  },
  ru: {
    updTitle: 'Обновление программы',
    updHeadline: 'Доступна новая версия',
    updDesc:
      'Это обновление содержит улучшения производительности и исправления ошибок. Рекомендуем обновиться сейчас.',
    updDownload: 'Обновить сейчас',
    updLater: 'Свернуть',
    updInstall: 'Перезапустить и установить',
    updDownloading: 'Загрузка обновления…',
    updFailed: 'Не удалось загрузить обновление. Проверьте сеть и повторите попытку.',
    updRetry: 'Повторить',
    updManual:
      'Автоматическое обновление не удалось. Скачайте последнюю версию со страницы загрузки и установите её вручную.',
    updManualUnsigned:
      'Эту версию нужно обновить вручную. Скачайте новую версию и установите её поверх текущей. Документы и настройки сохранятся.',
    updUpToDate: 'У вас последняя версия ({version}).',
    updCheckFailed: 'Не удалось проверить обновления. Проверьте сеть и повторите попытку.',
    updOpenDownload: 'Открыть страницу загрузки',
  },
  ar: {
    updTitle: 'تحديث البرنامج',
    updHeadline: 'يتوفر إصدار جديد',
    updDesc: 'يتضمن هذا التحديث تحسينات في الأداء وإصلاحات للأخطاء. نوصي بالتحديث الآن.',
    updDownload: 'التحديث الآن',
    updLater: 'تصغير',
    updInstall: 'إعادة التشغيل والتثبيت',
    updDownloading: 'جارٍ تنزيل التحديث…',
    updFailed: 'فشل تنزيل التحديث. تحقق من الشبكة وحاول مرة أخرى.',
    updRetry: 'إعادة المحاولة',
    updManual: 'فشل التحديث التلقائي. يرجى تنزيل أحدث إصدار من صفحة التنزيل وتثبيته يدويًا.',
    updManualUnsigned:
      'يتطلب هذا الإصدار تحديثًا يدويًا. نزّل الإصدار الجديد وثبّته مكان الإصدار الحالي. ستبقى مستنداتك وإعداداتك كما هي.',
    updUpToDate: 'أنت على أحدث إصدار (الإصدار {version}).',
    updCheckFailed: 'تعذر التحقق من التحديثات. تحقق من الشبكة وحاول مرة أخرى.',
    updOpenDownload: 'فتح صفحة التنزيل',
  },
  pt: {
    updTitle: 'Atualização de Software',
    updHeadline: 'Uma nova versão está disponível',
    updDesc:
      'Esta atualização inclui melhorias de desempenho e correções de erros. Recomendamos atualizar agora.',
    updDownload: 'Atualizar agora',
    updLater: 'Minimizar',
    updInstall: 'Reiniciar e instalar',
    updDownloading: 'Baixando a atualização…',
    updFailed: 'Falha no download. Verifique sua rede e tente novamente.',
    updRetry: 'Tentar novamente',
    updManual:
      'A atualização automática falhou. Baixe a versão mais recente na página de download e instale manualmente.',
    updManualUnsigned:
      'Esta versão requer atualização manual. Baixe a nova versão e instale-a sobre a atual. Seus documentos e configurações serão mantidos.',
    updUpToDate: 'Você está atualizado (versão {version}).',
    updCheckFailed: 'Não foi possível procurar atualizações. Verifique sua rede e tente novamente.',
    updOpenDownload: 'Abrir página de download',
  },
  it: {
    updTitle: 'Aggiornamento software',
    updHeadline: 'È disponibile una nuova versione',
    updDesc:
      'Questo aggiornamento include miglioramenti delle prestazioni e correzioni di bug. Consigliamo di aggiornare subito.',
    updDownload: 'Aggiorna ora',
    updLater: 'Riduci a icona',
    updInstall: 'Riavvia e installa',
    updDownloading: "Download dell'aggiornamento…",
    updFailed: 'Download non riuscito. Controlla la rete e riprova.',
    updRetry: 'Riprova',
    updManual:
      "Aggiornamento automatico non riuscito. Scarica l'ultima versione dalla pagina di download e installala manualmente.",
    updManualUnsigned:
      'Questa versione richiede un aggiornamento manuale. Scarica la nuova versione e installala al posto di quella attuale. I documenti e le impostazioni verranno conservati.',
    updUpToDate: 'Sei aggiornato (versione {version}).',
    updCheckFailed: 'Impossibile controllare gli aggiornamenti. Verifica la rete e riprova.',
    updOpenDownload: 'Apri pagina di download',
  },
  pl: {
    updTitle: 'Aktualizacja oprogramowania',
    updHeadline: 'Dostępna jest nowa wersja',
    updDesc:
      'Ta aktualizacja zawiera ulepszenia wydajności i poprawki błędów. Zalecamy aktualizację teraz.',
    updDownload: 'Aktualizuj teraz',
    updLater: 'Zminimalizuj',
    updInstall: 'Uruchom ponownie i zainstaluj',
    updDownloading: 'Pobieranie aktualizacji…',
    updFailed: 'Pobieranie nie powiodło się. Sprawdź sieć i spróbuj ponownie.',
    updRetry: 'Spróbuj ponownie',
    updManual:
      'Automatyczna aktualizacja nie powiodła się. Pobierz najnowszą wersję ze strony pobierania i zainstaluj ją ręcznie.',
    updManualUnsigned:
      'Tę wersję trzeba zaktualizować ręcznie. Pobierz nową wersję i zainstaluj ją w miejsce obecnej. Dokumenty i ustawienia zostaną zachowane.',
    updUpToDate: 'Masz aktualną wersję ({version}).',
    updCheckFailed: 'Nie udało się sprawdzić aktualizacji. Sprawdź sieć i spróbuj ponownie.',
    updOpenDownload: 'Otwórz stronę pobierania',
  },
  cs: {
    updTitle: 'Aktualizace softwaru',
    updHeadline: 'Je k dispozici nová verze',
    updDesc:
      'Tato aktualizace obsahuje vylepšení výkonu a opravy chyb. Doporučujeme aktualizovat hned.',
    updDownload: 'Aktualizovat nyní',
    updLater: 'Minimalizovat',
    updInstall: 'Restartovat a nainstalovat',
    updDownloading: 'Stahování aktualizace…',
    updFailed: 'Stažení aktualizace se nezdařilo. Zkontrolujte síť a zkuste to znovu.',
    updRetry: 'Zkusit znovu',
    updManual:
      'Automatická aktualizace se nezdařila. Stáhněte si nejnovější verzi ze stránky pro stažení a nainstalujte ji ručně.',
    updManualUnsigned:
      'Tuto verzi je třeba aktualizovat ručně. Stáhněte si novou verzi a nainstalujte ji místo té stávající. Dokumenty i nastavení zůstanou zachovány.',
    updUpToDate: 'Máte aktuální verzi ({version}).',
    updCheckFailed: 'Aktualizace se nepodařilo zkontrolovat. Zkontrolujte síť a zkuste to znovu.',
    updOpenDownload: 'Otevřít stránku pro stažení',
  },
  nl: {
    updTitle: 'Software-update',
    updHeadline: 'Er is een nieuwe versie beschikbaar',
    updDesc:
      'Deze update bevat prestatieverbeteringen en foutoplossingen. We raden aan nu bij te werken.',
    updDownload: 'Nu bijwerken',
    updLater: 'Minimaliseren',
    updInstall: 'Opnieuw starten en installeren',
    updDownloading: 'Update wordt gedownload…',
    updFailed: 'Download mislukt. Controleer uw netwerk en probeer het opnieuw.',
    updRetry: 'Opnieuw proberen',
    updManual:
      'Automatische update mislukt. Download de nieuwste versie via de downloadpagina en installeer deze handmatig.',
    updManualUnsigned:
      'Deze versie moet je handmatig bijwerken. Download de nieuwe versie en installeer die over de huidige. Je documenten en instellingen blijven behouden.',
    updUpToDate: 'U bent up-to-date (versie {version}).',
    updCheckFailed:
      'Kan niet controleren op updates. Controleer uw netwerk en probeer het opnieuw.',
    updOpenDownload: 'Downloadpagina openen',
  },
  ms: {
    updTitle: 'Kemas Kini Perisian',
    updHeadline: 'Versi baharu tersedia',
    updDesc:
      'Kemas kini ini merangkumi penambahbaikan prestasi dan pembetulan pepijat. Kami syorkan kemas kini sekarang.',
    updDownload: 'Kemas Kini Sekarang',
    updLater: 'Minimumkan',
    updInstall: 'Mula Semula & Pasang',
    updDownloading: 'Memuat turun kemas kini…',
    updFailed: 'Muat turun gagal. Semak rangkaian anda dan cuba lagi.',
    updRetry: 'Cuba Lagi',
    updManual:
      'Kemas kini automatik gagal. Sila muat turun versi terkini dari halaman muat turun dan pasang secara manual.',
    updManualUnsigned:
      'Versi ini perlu dikemas kini secara manual. Muat turun versi baharu dan pasangkannya untuk menggantikan versi semasa. Dokumen dan tetapan anda akan dikekalkan.',
    updUpToDate: 'Anda menggunakan versi terkini (versi {version}).',
    updCheckFailed: 'Tidak dapat menyemak kemas kini. Semak rangkaian anda dan cuba lagi.',
    updOpenDownload: 'Buka Halaman Muat Turun',
  },
  he: {
    updTitle: 'עדכון תוכנה',
    updHeadline: 'גרסה חדשה זמינה',
    updDesc: 'עדכון זה כולל שיפורי ביצועים ותיקוני באגים. מומלץ לעדכן עכשיו.',
    updDownload: 'עדכן עכשיו',
    updLater: 'מזער',
    updInstall: 'הפעל מחדש והתקן',
    updDownloading: 'מוריד את העדכון…',
    updFailed: 'ההורדה נכשלה. בדוק את הרשת ונסה שוב.',
    updRetry: 'נסה שוב',
    updManual: 'העדכון האוטומטי נכשל. הורד את הגרסה העדכנית מדף ההורדות והתקן אותה ידנית.',
    updManualUnsigned:
      'יש לעדכן גרסה זו ידנית. יש להוריד את הגרסה החדשה ולהתקין אותה במקום הגרסה הנוכחית. המסמכים וההגדרות יישמרו.',
    updUpToDate: 'הגרסה שלך עדכנית (גרסה {version}).',
    updCheckFailed: 'לא ניתן לבדוק עדכונים. בדקו את הרשת ונסו שוב.',
    updOpenDownload: 'פתח את דף ההורדות',
  },
  hi: {
    updTitle: 'सॉफ़्टवेयर अपडेट',
    updHeadline: 'नया संस्करण उपलब्ध है',
    updDesc:
      'इस अपडेट में प्रदर्शन सुधार और बग फ़िक्स शामिल हैं। हम अभी अपडेट करने की सलाह देते हैं।',
    updDownload: 'अभी अपडेट करें',
    updLater: 'छोटा करें',
    updInstall: 'पुनरारंभ करें और इंस्टॉल करें',
    updDownloading: 'अपडेट डाउनलोड हो रहा है…',
    updFailed: 'डाउनलोड विफल रहा। अपना नेटवर्क जाँचें और पुनः प्रयास करें।',
    updRetry: 'पुनः प्रयास करें',
    updManual:
      'स्वचालित अपडेट विफल रहा। कृपया डाउनलोड पृष्ठ से नवीनतम संस्करण प्राप्त करें और मैन्युअल रूप से इंस्टॉल करें।',
    updManualUnsigned:
      'इस संस्करण को खुद अपडेट करना होगा। नया संस्करण डाउनलोड करें और मौजूदा संस्करण की जगह इंस्टॉल करें। आपके दस्तावेज़ और सेटिंग बनी रहेंगी।',
    updUpToDate: 'आप अपडेटेड हैं (संस्करण {version}).',
    updCheckFailed: 'अपडेट जांच नहीं हो सकी। अपना नेटवर्क जांचें और फिर से प्रयास करें।',
    updOpenDownload: 'डाउनलोड पृष्ठ खोलें',
  },
  'zh-TW': {
    updTitle: '軟體更新',
    updHeadline: '發現新版本',
    updDesc: '新版本包含效能改進與問題修復，建議立即更新。',
    updDownload: '立即更新',
    updLater: '最小化',
    updInstall: '立即重新啟動安裝',
    updDownloading: '正在下載更新…',
    updFailed: '更新下載失敗，請檢查網路後重試。',
    updRetry: '重試',
    updManual: '自動更新失敗，請從下載頁面取得最新版本並手動安裝。',
    updManualUnsigned: '此版本需要手動更新。請下載新版本並覆蓋安裝，文件和設定都會保留。',
    updUpToDate: '已是最新版本（{version}）。',
    updCheckFailed: '無法檢查更新，請檢查網路後重試。',
    updOpenDownload: '前往下載頁面',
  },
})

const FIRST_CHECK_DELAY_MS = 15_000
const RECHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

// After this many failed download/apply attempts for the same version the
// dialog stops offering "retry" and guides the user to a manual download
// instead. Covers permanently broken update paths — most importantly a
// code-signing identity (Apple Team ID) change, which Squirrel.Mac rejects
// on every retry while the error looks like a download failure to the user.
const MANUAL_FALLBACK_AFTER = 2
// Used when the current platform has no matching asset in the release metadata.
const DOWNLOAD_PAGE_URL = `https://github.com/${PRODUCT_REPO_SLUG}/releases/latest`

/// electron-builder's FpmTarget writes a `package-type` file ("deb") next to
/// app-update.yml for the deb build, and electron-updater reads that same file
/// to pick its DebUpdater — the mechanism that lets a deb install self-update
/// (the install runs dpkg behind a pkexec prompt). AppImage runs carry no
/// package-type; their updater keys off the APPIMAGE env var instead. Anything
/// else is not an install this updater can replace, so it answers null.
///
/// Only deb is claimed here: rpm keeps `rpm.publish: null` in
/// electron-builder.cjs, so an rpm bake carries neither app-update.yml nor
/// package-type and the feed has no .rpm entry, which means RpmUpdater can
/// never be selected. Widening this to 'rpm' without publishing that target
/// would advertise an upgrade path that does not exist.
function linuxPackageType(): 'deb' | null {
  try {
    const value = readFileSync(path.join(process.resourcesPath, 'package-type'), 'utf8').trim()
    return value === 'deb' ? 'deb' : null
  } catch {
    return null
  }
}

/// Picks the manual-install artifact for this platform/arch from the update
/// feed's file list: macOS wants the dmg matching process.arch (the zip is
/// Squirrel-only), Windows the NSIS exe matching process.arch (the arm64 one
/// carries an -arm64 suffix, the x64 one no arch), Linux the package the
/// running install self-updates to — the AppImage for AppImage runs, the deb
/// for a deb install (the AppImage is a different install lineage and cannot
/// upgrade a deb). Served feeds may carry either feed-relative names or
/// absolute URLs, but only their basename is used. The final URL targets
/// the versioned release in the public product repository.
function manualDownloadUrlFor(info: UpdateInfo): string | null {
  const basenames = (info.files ?? []).flatMap((file) => {
    try {
      const pathname = new URL(file.url, 'https://metadata.invalid/').pathname
      const basename = pathname.slice(pathname.lastIndexOf('/') + 1)
      return basename ? [decodeURIComponent(basename)] : []
    } catch {
      return []
    }
  })
  const pick = (match: (basename: string) => boolean): string | null =>
    basenames.find(match) ?? null
  let chosen: string | null
  if (process.platform === 'darwin') {
    const arm =
      pick((name) => name.endsWith('-arm64.dmg')) ?? pick((name) => name.endsWith('-universal.dmg'))
    const x64 = pick((name) => name.endsWith('.dmg') && !/-(arm64|universal)\.dmg$/.test(name))
    chosen = process.arch === 'arm64' ? (arm ?? x64) : (x64 ?? arm)
  } else if (process.platform === 'win32') {
    const arm = pick((name) => name.endsWith('-arm64.exe'))
    const x64 = pick((name) => name.endsWith('.exe') && !name.endsWith('-arm64.exe'))
    chosen = process.arch === 'arm64' ? (arm ?? x64) : (x64 ?? arm)
  } else {
    // a deb install must be offered the deb, not the AppImage
    const extension = !process.env.APPIMAGE && linuxPackageType() === 'deb' ? '.deb' : '.AppImage'
    chosen = pick((name) => name.endsWith(extension))
  }
  if (chosen === null) return null
  return `https://github.com/${PRODUCT_REPO_SLUG}/releases/download/v${encodeURIComponent(info.version)}/${encodeURIComponent(chosen)}`
}

let started = false
// version the user declined this session — don't nag again until next launch
let dismissedVersion: string | null = null
// re-shows the GENOFFICE_FAKE_UPDATE window so the manual check is
// exercisable in dev runs too
let fakeShowAgain: (() => void) | null = null
let manualCheckInFlight = false
// set by initAutoUpdater; drops the download state of the channel being left
let resetDownloadFlow: (() => void) | null = null

// electron-updater feed name per user-facing channel. The platform suffix is
// appended by electron-updater itself: 'beta' resolves to beta.yml on
// Windows, beta-mac.yml on macOS, beta-linux.yml on Linux x64.
const CHANNEL_FEED: Record<UpdateChannel, string> = { stable: 'latest', beta: 'beta' }

// true once the packaged-run updater is configured; channel switches before
// that (or in dev runs) must not touch electron-updater
let updaterActive = false

// The check in flight is quiet when a background timer started it: the package
// then downloads in the background and the app installs it when it quits
// (genoffice#2389). A check the user asked for — the Help entry, the About
// dialog button, a channel switch — opens the update card instead.
let quietCheck = false

function log(...args: unknown[]): void {
  console.log('[updater]', ...args)
}

function uiStrings(): UpdateUiStrings {
  const lang = getUiLang()
  return {
    title: tUpd(lang, 'updTitle'),
    headline: tUpd(lang, 'updHeadline'),
    desc: tUpd(lang, 'updDesc'),
    download: tUpd(lang, 'updDownload'),
    later: tUpd(lang, 'updLater'),
    install: tUpd(lang, 'updInstall'),
    downloading: tUpd(lang, 'updDownloading'),
    failed: tUpd(lang, 'updFailed'),
    retry: tUpd(lang, 'updRetry'),
    manualDesc: tUpd(lang, 'updManual'),
    openDownload: tUpd(lang, 'updOpenDownload'),
  }
}

function initialState(version: string, installOnQuit = true): UpdateUiState {
  return {
    installOnQuit,
    phase: 'available',
    version,
    currentVersion: app.getVersion(),
    percent: 0,
    lang: htmlLang(getUiLang()),
    strings: uiStrings(),
  }
}

export function applyUpdateChannel(channel: UpdateChannel): void {
  if (!updaterActive) return
  resetDownloadFlow?.()
  // the user asked for this channel: it gets the card, not a quiet download
  quietCheck = false
  autoUpdater.channel = CHANNEL_FEED[channel]
  // the channel setter unconditionally flips allowDowngrade to true; force it
  // back off since a beta user switching to stable must not downgrade
  autoUpdater.allowDowngrade = false
  log('channel switched:', channel)
  autoUpdater.checkForUpdates().catch((err) => log('check failed:', err?.message ?? err))
}

/** User-triggered check (Help > Check for Updates… / the About dialog button).
 * Unlike the silent launch/periodic checks, every outcome gets explicit
 * feedback: an available update opens the standard update window (even a
 * version dismissed with "later" this session — the user just asked for it),
 * up-to-date and failure each get a dialog, and installs with no self-update
 * mechanism (dev runs, an unpacked or rpm/flatpak Linux install) are pointed
 * at the download page instead of being told they're current. */
export async function checkForUpdatesNow(): Promise<void> {
  if (manualCheckInFlight) return
  manualCheckInFlight = true
  try {
    const lang = getUiLang()
    if (process.windowsStore) {
      try {
        await shell.openExternal('ms-windows-store://downloadsandupdates')
      } catch {
        await dialog.showMessageBox({
          type: 'warning',
          title: 'Microsoft Store',
          message: tUpd(lang, 'updCheckFailed'),
        })
      }
      return
    }
    if (fakeShowAgain) {
      fakeShowAgain()
      return
    }
    if (!updaterActive) {
      const { response } = await dialog.showMessageBox({
        type: 'info',
        title: tUpd(lang, 'updTitle'),
        message: tUpd(lang, 'updManual'),
        buttons: ['OK', tUpd(lang, 'updOpenDownload')],
        defaultId: 0,
        cancelId: 0,
      })
      if (response === 1) void shell.openExternal(DOWNLOAD_PAGE_URL)
      return
    }
    dismissedVersion = null
    // the user asked for it: the card, not a quiet download
    quietCheck = false
    let result
    try {
      result = await autoUpdater.checkForUpdates()
      if (result === null) throw new Error('Update check was skipped')
    } catch (err) {
      log('manual check failed:', (err as Error)?.message ?? err)
      await dialog.showMessageBox({
        type: 'warning',
        title: tUpd(lang, 'updTitle'),
        message: tUpd(lang, 'updCheckFailed'),
        buttons: ['OK'],
        defaultId: 0,
        cancelId: 0,
      })
      return
    }
    // an available update already opened the update window via the
    // 'update-available' handler; only "nothing new" needs a dialog here
    if (result.isUpdateAvailable) return
    await dialog.showMessageBox({
      type: 'info',
      title: tUpd(lang, 'updTitle'),
      message: tUpd(lang, 'updUpToDate', { version: app.getVersion() }),
      buttons: ['OK'],
      defaultId: 0,
      cancelId: 0,
    })
  } finally {
    manualCheckInFlight = false
  }
}

export function initAutoUpdater(
  getWindow: () => BrowserWindow | null,
  initialChannel: UpdateChannel = 'stable',
  /** Settings › "Check for updates automatically"; read at every background check (genoffice#2127) */
  autoCheckEnabled: () => boolean = () => true,
  /** Settings › "Install updates silently" (on by default): a background check
   *  downloads the package quietly and installs it on quit instead of opening the card */
  silentInstallEnabled: () => boolean = () => true,
): void {
  if (process.windowsStore || started) return
  started = true
  setUpdateParentWindow(getWindow)

  // dev preview of the update window with a simulated download
  if (!app.isPackaged && process.env.GENOFFICE_FAKE_UPDATE) {
    initFakeUpdate(getWindow, process.env.GENOFFICE_FAKE_UPDATE)
    return
  }
  // Unpacked runs have no app-update.yml and must not hit the CDN with a
  // dev version. Windows updates via NSIS (latest.yml), macOS via the zip
  // target + latest-mac.yml (Squirrel.Mac requires a signed, notarized app
  // — dmg is first-install only), Linux via latest-linux.yml. On Linux
  // self-update is available to AppImage runs (electron-updater's
  // AppImageUpdater needs the APPIMAGE env var the AppImage runtime sets)
  // and to deb installs (electron-updater reads the baked
  // resources/package-type file and installs through DebUpdater). Prompting
  // those users to update manually — "Automatic update failed…" on a plain
  // check — because the updater never started is genoffice#2325.
  if (!app.isPackaged) return
  const isLinuxAppImage = process.platform === 'linux' && Boolean(process.env.APPIMAGE)
  const isLinuxDeb =
    process.platform === 'linux' && !isLinuxAppImage && linuxPackageType() === 'deb'
  if (
    process.platform !== 'win32' &&
    process.platform !== 'darwin' &&
    !isLinuxAppImage &&
    !isLinuxDeb
  )
    return

  const [owner, repo] = PRODUCT_REPO_SLUG.split('/')
  autoUpdater.setFeedURL({ provider: 'github', owner: owner!, repo: repo! })
  updaterActive = true
  autoUpdater.channel = CHANNEL_FEED[initialChannel]
  // the channel setter unconditionally flips allowDowngrade to true; force it
  // back off since a beta user switching to stable must not downgrade
  autoUpdater.allowDowngrade = false
  autoUpdater.autoDownload = false
  // if the user picked "later" after download, install on normal quit. Not for
  // a deb: DebUpdater installs through `dpkg -i` behind a pkexec prompt, and a
  // root password dialog standing in front of a quit the user did not relate
  // to an update is worse than the click the explicit button asks for.
  autoUpdater.autoInstallOnAppQuit = !isLinuxDeb
  // full-package policy: never attempt blockmap differential downloads
  // (CI does not publish .blockmap files)
  autoUpdater.disableDifferentialDownload = true
  installResumeDownload(autoUpdater as unknown as Parameters<typeof installResumeDownload>[0])

  // An ad hoc signed mac build (1.0.x before notarization) cannot install an update:
  // Squirrel.Mac rejects it only after downloading the full zip, twice. Such a build skips
  // the download and offers the release download straight away.
  let canSelfInstall = true
  if (process.platform === 'darwin') {
    void macCanSelfUpdate(app.getPath('exe')).then((ok) => {
      canSelfInstall = ok
      if (!ok) {
        autoUpdater.autoInstallOnAppQuit = false
        log('ad hoc signed build: updates are offered as a manual download')
      }
    })
  }

  let latestSeenVersion: string | null = null
  // CDN installer link for latestSeenVersion (channel/track/arch-correct);
  // null falls back to the generic download page
  let manualDownloadUrl: string | null = null
  // consecutive failed attempts for latestSeenVersion; a download can fail
  // through the downloadUpdate() rejection OR only through the 'error' event
  // (macOS: Squirrel.Mac reports signature/apply failures natively), so both
  // paths funnel into failDownload() and the in-flight flag dedupes them
  let failedAttempts = 0
  let downloadInFlight = false
  // where latestSeenVersion got to, so re-opening the window for the same
  // version (a manual check after "later") resumes there instead of offering
  // "Update Now" over a download that is running or already finished
  let phase: UpdatePhase = 'available'
  let percent = 0
  // the running download's token plus a generation stamp, so a channel switch
  // can cancel the request and its late rejection cannot fail the next one
  let downloadToken: CancellationToken | null = null
  let downloadGen = 0
  let macReadyListener: (() => void) | null = null

  const stopWaitingForMac = (): void => {
    if (!macReadyListener) return
    nativeUpdater.removeListener('update-downloaded', macReadyListener)
    macReadyListener = null
  }

  const setPhase = (patch: { phase: UpdatePhase; percent?: number }): void => {
    phase = patch.phase
    if (patch.percent !== undefined) percent = patch.percent
    pushUpdateState(patch)
  }

  const failDownload = (): void => {
    if (!downloadInFlight) return
    stopWaitingForMac()
    downloadInFlight = false
    failedAttempts += 1
    setPhase({ phase: failedAttempts >= MANUAL_FALLBACK_AFTER ? 'manual' : 'error' })
  }

  // electron-updater cannot discard a finished download, so a package from
  // the previous channel is made stale instead: it is never installed (not on
  // quit, not via the window) and the next channel's update-available starts
  // the flow over from 'available'
  resetDownloadFlow = () => {
    if (latestSeenVersion === null) return
    log('channel switch: dropping', latestSeenVersion, 'in phase', phase)
    autoUpdater.autoInstallOnAppQuit = false
    stopWaitingForMac()
    downloadToken?.cancel()
    downloadToken = null
    downloadGen += 1
    latestSeenVersion = null
    manualDownloadUrl = null
    failedAttempts = 0
    downloadInFlight = false
    phase = 'available'
    percent = 0
    clearUpdateState()
  }

  /** Download the version on offer. The card's "Update Now" button and the
   *  quiet background download share this path. */
  const startDownload = (): void => {
    // an ad hoc signed mac build could not install it: never fetch the zip
    if (
      !latestSeenVersion ||
      !canSelfInstall ||
      downloadInFlight ||
      phase === 'downloaded' ||
      phase === 'manual'
    )
      return
    downloadInFlight = true
    setPhase({ phase: 'downloading', percent: 0 })
    const gen = ++downloadGen
    downloadToken = new CancellationToken()
    autoUpdater.downloadUpdate(downloadToken).catch((err) => {
      if (gen !== downloadGen) return
      log('download failed:', err?.message ?? err)
      failDownload()
    })
  }

  const actions = {
    onDownload: startDownload,
    onInstall: () => {
      if (!latestSeenVersion || !canSelfInstall || phase !== 'downloaded') return
      const gen = downloadGen
      closeUpdateWindow()
      // Let the card close, but ignore an install invalidated in the meantime.
      setImmediate(() => {
        if (gen === downloadGen && phase === 'downloaded') autoUpdater.quitAndInstall(true, true)
      })
    },
    onLater: () => {
      dismissedVersion = latestSeenVersion
      closeUpdateWindow()
    },
    onOpenDownload: () => {
      void shell.openExternal(manualDownloadUrl ?? DOWNLOAD_PAGE_URL)
    },
  }

  autoUpdater.on('error', (err) => {
    // network failures during background checks are expected; only surface
    // when the user is watching a download
    log('error:', err?.message ?? err)
    failDownload()
  })

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    if (info.version === dismissedVersion) return
    const sameVersionRecheck = info.version === latestSeenVersion
    // progress/downloaded/error events carry no version, so a newer release
    // landing while the previous one is downloading or already downloaded
    // stays out until that flow ends (it installs on quit and the next launch
    // picks up the newer one); it must not hijack the open window
    if (!sameVersionRecheck && (downloadInFlight || phase === 'downloaded')) {
      log('update available:', info.version, 'ignored while', latestSeenVersion, 'is', phase)
      // an explicit check still owes feedback: bring back the flow in progress
      // (a background recheck stays quiet)
      if (manualCheckInFlight && !isUpdateWindowOpen()) {
        const version = latestSeenVersion ?? info.version
        showUpdateWindow(
          getWindow(),
          { ...initialState(version, !isLinuxDeb), phase, percent },
          actions,
        )
      }
      return
    }
    if (!sameVersionRecheck) {
      failedAttempts = 0
      phase = 'available'
      percent = 0
    }
    latestSeenVersion = info.version
    manualDownloadUrl = manualDownloadUrlFor(info)
    log('update available:', info.version)
    const quiet = quietCheck && !manualCheckInFlight && silentInstallEnabled()
    if (!canSelfInstall) {
      if (sameVersionRecheck && isUpdateWindowOpen()) return
      phase = 'manual'
      const state = initialState(info.version, false)
      state.strings.manualDesc = tUpd(getUiLang(), 'updManualUnsigned')
      if (quiet && !isUpdateWindowOpen()) {
        // A manual-only build still needs a download link. Announce it on Home
        // and in Settings without taking focus away from an open document.
        prepareUpdate({ ...state, phase }, actions)
        pushUpdateState({ phase })
      } else {
        showUpdateWindow(getWindow(), { ...state, phase }, actions)
      }
      return
    }
    if (quiet && !isLinuxDeb) {
      // quiet path: no card, the package downloads in the background and the
      // app installs it when it quits (genoffice#2389). Not for a deb: its
      // install is the pkexec-backed `dpkg -i` that only the explicit
      // "Restart to install" button may start, so a silent download with no
      // card would leave the package sitting there uninstalled
      // Preserve the ready indicator and the manual fallback on periodic rechecks.
      if (downloadInFlight || phase === 'downloaded' || phase === 'manual') return
      prepareUpdate(initialState(info.version), actions)
      startDownload()
      return
    }
    // a periodic recheck resolving to the version the open dialog already
    // shows must not reset its phase to 'available' — that would wipe an
    // in-progress download or a terminal 'manual' fallback back to the
    // "Update Now" offer
    if (sameVersionRecheck && isUpdateWindowOpen()) return
    showUpdateWindow(
      getWindow(),
      { ...initialState(info.version, !isLinuxDeb), phase, percent },
      actions,
    )
  })

  autoUpdater.on('download-progress', (progress) => {
    if (!downloadInFlight) return
    setPhase({ phase: 'downloading', percent: progress.percent })
  })

  autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
    if (!downloadInFlight || info.version !== latestSeenVersion || macReadyListener) {
      log('downloaded:', info.version, 'ignored (stale or duplicate)')
      return
    }
    // MacUpdater checks this flag immediately after emitting the zip event.
    // Keep it enabled so Squirrel will fetch and verify the package.
    autoUpdater.autoInstallOnAppQuit = !isLinuxDeb
    const ready = (): void => {
      macReadyListener = null
      log('ready to install:', info.version)
      downloadInFlight = false
      failedAttempts = 0
      setPhase({ phase: 'downloaded', percent: 100 })
    }
    if (process.platform === 'darwin') {
      // electron-updater has a zip, but only the native event confirms staging.
      // Keep failures (including signature rejection) on the normal retry path.
      macReadyListener = ready
      nativeUpdater.once('update-downloaded', ready)
      setPhase({ phase: 'downloading', percent: 100 })
    } else {
      ready()
    }
  })

  const check = (): void => {
    // turned off: only an explicit check (Help › Check for Updates…, a channel switch) asks the feed
    if (!autoCheckEnabled()) return
    // a background check is quiet: the package downloads in the background and
    // the app installs it when it quits (genoffice#2389)
    // A timer can join an in-flight check the user requested. Keep its visible feedback.
    quietCheck = !manualCheckInFlight
    autoUpdater.checkForUpdates().catch((err) => log('check failed:', err?.message ?? err))
  }
  setTimeout(check, FIRST_CHECK_DELAY_MS)
  setInterval(check, RECHECK_INTERVAL_MS)
}

/** unpacked-run simulation: real window + IPC, fake download that completes */
function initFakeUpdate(getWindow: () => BrowserWindow | null, version: string): void {
  let timer: NodeJS.Timeout | null = null
  const actions = {
    onDownload: () => {
      let pct = 0
      pushUpdateState({ phase: 'downloading', percent: 0 })
      timer = setInterval(() => {
        pct += 4
        if (pct >= 100) {
          if (timer) clearInterval(timer)
          pushUpdateState({ phase: 'downloaded', percent: 100 })
        } else {
          pushUpdateState({ phase: 'downloading', percent: pct })
        }
      }, 100)
    },
    onInstall: () => {
      log('[fake] install requested')
      closeUpdateWindow()
    },
    onLater: () => {
      if (timer) clearInterval(timer)
      closeUpdateWindow()
    },
    onOpenDownload: () => {
      log('[fake] open download page requested')
    },
  }
  fakeShowAgain = () => showUpdateWindow(getWindow(), initialState(version), actions)
  setTimeout(() => fakeShowAgain?.(), 1500)
}
