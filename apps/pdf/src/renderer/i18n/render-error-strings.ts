/**
 * Render-error fallback strings (editor and page error boundaries). English is
 * the base; every locale overrides all of it (same spread pattern as the
 * document-protection strings).
 */
const renderErrorStrings = {
  editorRenderErrorTitle: 'This document could not be displayed',
  editorRenderErrorBody: 'Reload it to keep working. Changes since your last save may be lost.',
  editorRenderErrorReload: 'Reload',
  pageRenderError: 'This page could not be displayed',
  pageLayerRenderError: 'Part of this page could not be displayed',
  pageRenderRetry: 'Try again',
}

type RenderErrorStrings = typeof renderErrorStrings

const localizedRenderErrorStrings: Record<string, RenderErrorStrings> = {
  zh: {
    editorRenderErrorTitle: '无法显示此文档',
    editorRenderErrorBody: '重新加载即可继续。上次保存后的更改可能会丢失。',
    editorRenderErrorReload: '重新加载',
    pageRenderError: '无法显示此页',
    pageLayerRenderError: '此页的部分内容无法显示',
    pageRenderRetry: '重试',
  },
  'zh-TW': {
    editorRenderErrorTitle: '無法顯示此文件',
    editorRenderErrorBody: '重新載入即可繼續。上次儲存後的變更可能會遺失。',
    editorRenderErrorReload: '重新載入',
    pageRenderError: '無法顯示此頁',
    pageLayerRenderError: '此頁的部分內容無法顯示',
    pageRenderRetry: '重試',
  },
  ja: {
    editorRenderErrorTitle: 'このドキュメントを表示できませんでした',
    editorRenderErrorBody:
      '再読み込みすると作業を続けられます。最後に保存した後の変更は失われる場合があります。',
    editorRenderErrorReload: '再読み込み',
    pageRenderError: 'このページを表示できませんでした',
    pageLayerRenderError: 'このページの一部を表示できませんでした',
    pageRenderRetry: '再試行',
  },
  ko: {
    editorRenderErrorTitle: '이 문서를 표시하지 못했습니다',
    editorRenderErrorBody:
      '다시 불러오면 계속 작업할 수 있습니다. 마지막으로 저장한 뒤의 변경 내용은 사라질 수 있습니다.',
    editorRenderErrorReload: '다시 불러오기',
    pageRenderError: '이 페이지를 표시하지 못했습니다',
    pageLayerRenderError: '이 페이지의 일부를 표시하지 못했습니다',
    pageRenderRetry: '다시 시도',
  },
  fr: {
    editorRenderErrorTitle: "Impossible d'afficher ce document",
    editorRenderErrorBody:
      'Rechargez-le pour continuer. Les modifications depuis le dernier enregistrement peuvent être perdues.',
    editorRenderErrorReload: 'Recharger',
    pageRenderError: "Impossible d'afficher cette page",
    pageLayerRenderError: "Une partie de cette page n'a pas pu être affichée",
    pageRenderRetry: 'Réessayer',
  },
  de: {
    editorRenderErrorTitle: 'Dieses Dokument konnte nicht angezeigt werden',
    editorRenderErrorBody:
      'Laden Sie es neu, um weiterzuarbeiten. Änderungen seit dem letzten Speichern gehen möglicherweise verloren.',
    editorRenderErrorReload: 'Neu laden',
    pageRenderError: 'Diese Seite konnte nicht angezeigt werden',
    pageLayerRenderError: 'Ein Teil dieser Seite konnte nicht angezeigt werden',
    pageRenderRetry: 'Erneut versuchen',
  },
  es: {
    editorRenderErrorTitle: 'No se pudo mostrar este documento',
    editorRenderErrorBody:
      'Vuelve a cargarlo para seguir trabajando. Es posible que se pierdan los cambios desde el último guardado.',
    editorRenderErrorReload: 'Volver a cargar',
    pageRenderError: 'No se pudo mostrar esta página',
    pageLayerRenderError: 'No se pudo mostrar parte de esta página',
    pageRenderRetry: 'Reintentar',
  },
  pt: {
    editorRenderErrorTitle: 'Não foi possível exibir este documento',
    editorRenderErrorBody:
      'Recarregue para continuar trabalhando. As alterações desde o último salvamento podem ser perdidas.',
    editorRenderErrorReload: 'Recarregar',
    pageRenderError: 'Não foi possível exibir esta página',
    pageLayerRenderError: 'Não foi possível exibir parte desta página',
    pageRenderRetry: 'Tentar novamente',
  },
  it: {
    editorRenderErrorTitle: 'Impossibile visualizzare questo documento',
    editorRenderErrorBody:
      "Ricaricalo per continuare. Le modifiche dall'ultimo salvataggio potrebbero andare perse.",
    editorRenderErrorReload: 'Ricarica',
    pageRenderError: 'Impossibile visualizzare questa pagina',
    pageLayerRenderError: 'Impossibile visualizzare parte di questa pagina',
    pageRenderRetry: 'Riprova',
  },
  ru: {
    editorRenderErrorTitle: 'Не удалось показать этот документ',
    editorRenderErrorBody:
      'Перезагрузите его, чтобы продолжить работу. Изменения после последнего сохранения могут быть потеряны.',
    editorRenderErrorReload: 'Перезагрузить',
    pageRenderError: 'Не удалось показать эту страницу',
    pageLayerRenderError: 'Не удалось показать часть этой страницы',
    pageRenderRetry: 'Повторить',
  },
  pl: {
    editorRenderErrorTitle: 'Nie można wyświetlić tego dokumentu',
    editorRenderErrorBody:
      'Załaduj go ponownie, aby kontynuować. Zmiany od ostatniego zapisu mogą zostać utracone.',
    editorRenderErrorReload: 'Załaduj ponownie',
    pageRenderError: 'Nie można wyświetlić tej strony',
    pageLayerRenderError: 'Nie można wyświetlić części tej strony',
    pageRenderRetry: 'Spróbuj ponownie',
  },
  cs: {
    editorRenderErrorTitle: 'Tento dokument nelze zobrazit',
    editorRenderErrorBody:
      'Načtěte jej znovu a pokračujte v práci. Změny od posledního uložení mohou být ztraceny.',
    editorRenderErrorReload: 'Načíst znovu',
    pageRenderError: 'Tuto stránku nelze zobrazit',
    pageLayerRenderError: 'Část této stránky nelze zobrazit',
    pageRenderRetry: 'Zkusit znovu',
  },
  nl: {
    editorRenderErrorTitle: 'Dit document kan niet worden weergegeven',
    editorRenderErrorBody:
      'Laad het opnieuw om verder te werken. Wijzigingen sinds de laatste keer opslaan kunnen verloren gaan.',
    editorRenderErrorReload: 'Opnieuw laden',
    pageRenderError: 'Deze pagina kan niet worden weergegeven',
    pageLayerRenderError: 'Een deel van deze pagina kan niet worden weergegeven',
    pageRenderRetry: 'Opnieuw proberen',
  },
  hu: {
    editorRenderErrorTitle: 'A dokumentum nem jeleníthető meg',
    editorRenderErrorBody:
      'Töltse be újra a folytatáshoz. Az utolsó mentés óta végzett módosítások elveszhetnek.',
    editorRenderErrorReload: 'Újratöltés',
    pageRenderError: 'Ez az oldal nem jeleníthető meg',
    pageLayerRenderError: 'Az oldal egy része nem jeleníthető meg',
    pageRenderRetry: 'Újra',
  },
  tr: {
    editorRenderErrorTitle: 'Bu belge görüntülenemedi',
    editorRenderErrorBody:
      'Çalışmaya devam etmek için yeniden yükleyin. Son kaydetmeden sonraki değişiklikler kaybolabilir.',
    editorRenderErrorReload: 'Yeniden yükle',
    pageRenderError: 'Bu sayfa görüntülenemedi',
    pageLayerRenderError: 'Bu sayfanın bir kısmı görüntülenemedi',
    pageRenderRetry: 'Yeniden dene',
  },
  vi: {
    editorRenderErrorTitle: 'Không thể hiển thị tài liệu này',
    editorRenderErrorBody:
      'Tải lại để tiếp tục làm việc. Các thay đổi kể từ lần lưu gần nhất có thể bị mất.',
    editorRenderErrorReload: 'Tải lại',
    pageRenderError: 'Không thể hiển thị trang này',
    pageLayerRenderError: 'Không thể hiển thị một phần của trang này',
    pageRenderRetry: 'Thử lại',
  },
  th: {
    editorRenderErrorTitle: 'ไม่สามารถแสดงเอกสารนี้ได้',
    editorRenderErrorBody: 'โหลดใหม่เพื่อทำงานต่อ การเปลี่ยนแปลงหลังการบันทึกครั้งล่าสุดอาจสูญหาย',
    editorRenderErrorReload: 'โหลดใหม่',
    pageRenderError: 'ไม่สามารถแสดงหน้านี้ได้',
    pageLayerRenderError: 'ไม่สามารถแสดงบางส่วนของหน้านี้ได้',
    pageRenderRetry: 'ลองอีกครั้ง',
  },
  id: {
    editorRenderErrorTitle: 'Dokumen ini tidak dapat ditampilkan',
    editorRenderErrorBody:
      'Muat ulang untuk melanjutkan. Perubahan sejak penyimpanan terakhir mungkin hilang.',
    editorRenderErrorReload: 'Muat ulang',
    pageRenderError: 'Halaman ini tidak dapat ditampilkan',
    pageLayerRenderError: 'Sebagian halaman ini tidak dapat ditampilkan',
    pageRenderRetry: 'Coba lagi',
  },
  ms: {
    editorRenderErrorTitle: 'Dokumen ini tidak dapat dipaparkan',
    editorRenderErrorBody:
      'Muat semula untuk meneruskan kerja. Perubahan sejak simpanan terakhir mungkin hilang.',
    editorRenderErrorReload: 'Muat semula',
    pageRenderError: 'Halaman ini tidak dapat dipaparkan',
    pageLayerRenderError: 'Sebahagian halaman ini tidak dapat dipaparkan',
    pageRenderRetry: 'Cuba lagi',
  },
  ar: {
    editorRenderErrorTitle: 'تعذّر عرض هذا المستند',
    editorRenderErrorBody: 'أعد تحميله لمتابعة العمل. قد تُفقد التغييرات التي أُجريت منذ آخر حفظ.',
    editorRenderErrorReload: 'إعادة التحميل',
    pageRenderError: 'تعذّر عرض هذه الصفحة',
    pageLayerRenderError: 'تعذّر عرض جزء من هذه الصفحة',
    pageRenderRetry: 'إعادة المحاولة',
  },
  he: {
    editorRenderErrorTitle: 'לא ניתן להציג את המסמך',
    editorRenderErrorBody:
      'טען אותו מחדש כדי להמשיך לעבוד. שינויים מאז השמירה האחרונה עלולים ללכת לאיבוד.',
    editorRenderErrorReload: 'טען מחדש',
    pageRenderError: 'לא ניתן להציג את הדף',
    pageLayerRenderError: 'לא ניתן להציג חלק מהדף',
    pageRenderRetry: 'נסה שוב',
  },
  hi: {
    editorRenderErrorTitle: 'यह दस्तावेज़ दिखाया नहीं जा सका',
    editorRenderErrorBody:
      'काम जारी रखने के लिए इसे फिर से लोड करें। पिछली बार सहेजने के बाद के बदलाव खो सकते हैं।',
    editorRenderErrorReload: 'फिर से लोड करें',
    pageRenderError: 'यह पृष्ठ दिखाया नहीं जा सका',
    pageLayerRenderError: 'इस पृष्ठ का कुछ हिस्सा दिखाया नहीं जा सका',
    pageRenderRetry: 'फिर से कोशिश करें',
  },
}

export const renderErrorStringsFor = (lang: string): RenderErrorStrings => ({
  ...renderErrorStrings,
  ...(localizedRenderErrorStrings[lang] ?? {}),
})
