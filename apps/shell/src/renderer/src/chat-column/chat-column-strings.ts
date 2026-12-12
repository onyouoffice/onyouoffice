import type { Lang } from '@genoffice/i18n'

/**
 * The chat column: Home's conversation beside the documents, and its toggle
 * in the tab strip. English is canonical; every language is listed so a
 * missing one is a type error.
 */
export interface ChatColumnStrings {
  /** column header while the conversation has no first question yet */
  title: string
  /** tab strip toggle while the column is hidden */
  show: string
  /** tab strip toggle while the column is shown */
  hide: string
  /** the column's close button; the conversation stays and comes back with the toggle */
  close: string
  expand: string
  /** the drag handle on the column's edge */
  resize: string
}

export const CHAT_COLUMN_STRINGS: Record<Lang, ChatColumnStrings> = {
  zh: {
    title: '对话',
    show: '显示对话',
    hide: '隐藏对话',
    close: '关闭对话',
    expand: '展开对话',
    resize: '调整对话栏宽度',
  },
  en: {
    title: 'Chat',
    show: 'Show the chat',
    hide: 'Hide the chat',
    close: 'Close the chat',
    expand: 'Expand chat',
    resize: 'Resize the chat',
  },
  ja: {
    title: 'チャット',
    show: 'チャットを表示',
    hide: 'チャットを隠す',
    close: 'チャットを閉じる',
    expand: 'チャットを広げる',
    resize: 'チャットの幅を変更',
  },
  ko: {
    title: '채팅',
    show: '채팅 보기',
    hide: '채팅 숨기기',
    close: '채팅 닫기',
    expand: '채팅 확장',
    resize: '채팅 너비 조절',
  },
  fr: {
    title: 'Discussion',
    show: 'Afficher la discussion',
    hide: 'Masquer la discussion',
    close: 'Fermer la discussion',
    expand: 'Agrandir la discussion',
    resize: 'Redimensionner la discussion',
  },
  de: {
    title: 'Chat',
    show: 'Chat anzeigen',
    hide: 'Chat ausblenden',
    close: 'Chat schließen',
    expand: 'Chat vergrößern',
    resize: 'Chatbreite ändern',
  },
  es: {
    title: 'Chat',
    show: 'Mostrar el chat',
    hide: 'Ocultar el chat',
    close: 'Cerrar el chat',
    expand: 'Ampliar chat',
    resize: 'Cambiar el ancho del chat',
  },
  th: {
    title: 'แชท',
    show: 'แสดงแชท',
    hide: 'ซ่อนแชท',
    close: 'ปิดแชท',
    expand: 'ขยายแชท',
    resize: 'ปรับความกว้างแชท',
  },
  id: {
    title: 'Obrolan',
    show: 'Tampilkan obrolan',
    hide: 'Sembunyikan obrolan',
    close: 'Tutup obrolan',
    expand: 'Perluas obrolan',
    resize: 'Ubah lebar obrolan',
  },
  ru: {
    title: 'Чат',
    show: 'Показать чат',
    hide: 'Скрыть чат',
    close: 'Закрыть чат',
    expand: 'Развернуть чат',
    resize: 'Изменить ширину чата',
  },
  ar: {
    title: 'الدردشة',
    show: 'إظهار الدردشة',
    hide: 'إخفاء الدردشة',
    close: 'إغلاق الدردشة',
    expand: 'توسيع المحادثة',
    resize: 'تغيير عرض الدردشة',
  },
  pt: {
    title: 'Chat',
    show: 'Mostrar o chat',
    hide: 'Ocultar o chat',
    close: 'Fechar o chat',
    expand: 'Expandir conversa',
    resize: 'Redimensionar o chat',
  },
  it: {
    title: 'Chat',
    show: 'Mostra la chat',
    hide: 'Nascondi la chat',
    close: 'Chiudi la chat',
    expand: 'Espandi chat',
    resize: 'Ridimensiona la chat',
  },
  pl: {
    title: 'Czat',
    show: 'Pokaż czat',
    hide: 'Ukryj czat',
    close: 'Zamknij czat',
    expand: 'Rozwiń czat',
    resize: 'Zmień szerokość czatu',
  },
  cs: {
    title: 'Chat',
    show: 'Zobrazit chat',
    hide: 'Skrýt chat',
    close: 'Zavřít chat',
    expand: 'Rozbalit chat',
    resize: 'Změnit šířku chatu',
  },
  nl: {
    title: 'Chat',
    show: 'Chat tonen',
    hide: 'Chat verbergen',
    close: 'Chat sluiten',
    expand: 'Chat vergroten',
    resize: 'Breedte van de chat aanpassen',
  },
  ms: {
    title: 'Sembang',
    show: 'Tunjukkan sembang',
    hide: 'Sembunyikan sembang',
    close: 'Tutup sembang',
    expand: 'Besarkan sembang',
    resize: 'Ubah lebar sembang',
  },
  he: {
    title: "צ'אט",
    show: "הצגת הצ'אט",
    hide: "הסתרת הצ'אט",
    close: "סגירת הצ'אט",
    expand: 'הרחבת הצ׳אט',
    resize: "שינוי רוחב הצ'אט",
  },
  hi: {
    title: 'चैट',
    show: 'चैट दिखाएँ',
    hide: 'चैट छिपाएँ',
    close: 'चैट बंद करें',
    expand: 'चैट फैलाएँ',
    resize: 'चैट की चौड़ाई बदलें',
  },
  'zh-TW': {
    title: '對話',
    show: '顯示對話',
    hide: '隱藏對話',
    close: '關閉對話',
    expand: '展開對話',
    resize: '調整對話欄寬度',
  },
  vi: {
    title: 'Trò chuyện',
    show: 'Hiện cuộc trò chuyện',
    hide: 'Ẩn cuộc trò chuyện',
    close: 'Đóng cuộc trò chuyện',
    expand: 'Mở rộng cuộc trò chuyện',
    resize: 'Đổi độ rộng khung trò chuyện',
  },
  tr: {
    title: 'Sohbet',
    show: 'Sohbeti göster',
    hide: 'Sohbeti gizle',
    close: 'Sohbeti kapat',
    expand: 'Sohbeti genişlet',
    resize: 'Sohbet genişliğini değiştir',
  },
  hu: {
    title: 'Csevegés',
    show: 'Csevegés megjelenítése',
    hide: 'Csevegés elrejtése',
    close: 'Csevegés bezárása',
    expand: 'Csevegés kibontása',
    resize: 'Csevegés szélességének módosítása',
  },
}

export function chatColumnStrings(lang: Lang): ChatColumnStrings {
  return CHAT_COLUMN_STRINGS[lang] ?? CHAT_COLUMN_STRINGS.en
}
