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
  history: string
  /** the drag handle on the column's edge */
  resize: string
}

export const CHAT_COLUMN_STRINGS: Record<Lang, ChatColumnStrings> = {
  zh: {
    title: '对话',
    show: '显示对话',
    hide: '隐藏对话',
    close: '关闭对话',
    expand: '只看对话',
    history: '对话列表',
    resize: '调整对话栏宽度',
  },
  en: {
    title: 'Chat',
    show: 'Show the chat',
    hide: 'Hide the chat',
    close: 'Close the chat',
    expand: 'Show chat only',
    history: 'All conversations',
    resize: 'Resize the chat',
  },
  ja: {
    title: 'チャット',
    show: 'チャットを表示',
    hide: 'チャットを隠す',
    close: 'チャットを閉じる',
    expand: 'チャットのみ表示',
    history: '会話一覧',
    resize: 'チャットの幅を変更',
  },
  ko: {
    title: '채팅',
    show: '채팅 보기',
    hide: '채팅 숨기기',
    close: '채팅 닫기',
    expand: '채팅만 보기',
    history: '대화 목록',
    resize: '채팅 너비 조절',
  },
  fr: {
    title: 'Discussion',
    show: 'Afficher la discussion',
    hide: 'Masquer la discussion',
    close: 'Fermer la discussion',
    expand: 'Voir le chat seul',
    history: 'Toutes les conversations',
    resize: 'Redimensionner la discussion',
  },
  de: {
    title: 'Chat',
    show: 'Chat anzeigen',
    hide: 'Chat ausblenden',
    close: 'Chat schließen',
    expand: 'Nur Chat anzeigen',
    history: 'Alle Unterhaltungen',
    resize: 'Chatbreite ändern',
  },
  es: {
    title: 'Chat',
    show: 'Mostrar el chat',
    hide: 'Ocultar el chat',
    close: 'Cerrar el chat',
    expand: 'Ver solo el chat',
    history: 'Todas las conversaciones',
    resize: 'Cambiar el ancho del chat',
  },
  th: {
    title: 'แชท',
    show: 'แสดงแชท',
    hide: 'ซ่อนแชท',
    close: 'ปิดแชท',
    expand: 'แสดงเฉพาะแชท',
    history: 'การสนทนาทั้งหมด',
    resize: 'ปรับความกว้างแชท',
  },
  id: {
    title: 'Obrolan',
    show: 'Tampilkan obrolan',
    hide: 'Sembunyikan obrolan',
    close: 'Tutup obrolan',
    expand: 'Hanya obrolan',
    history: 'Semua percakapan',
    resize: 'Ubah lebar obrolan',
  },
  ru: {
    title: 'Чат',
    show: 'Показать чат',
    hide: 'Скрыть чат',
    close: 'Закрыть чат',
    expand: 'Только чат',
    history: 'Все чаты',
    resize: 'Изменить ширину чата',
  },
  ar: {
    title: 'الدردشة',
    show: 'إظهار الدردشة',
    hide: 'إخفاء الدردشة',
    close: 'إغلاق الدردشة',
    expand: 'عرض المحادثة فقط',
    history: 'كل المحادثات',
    resize: 'تغيير عرض الدردشة',
  },
  pt: {
    title: 'Chat',
    show: 'Mostrar o chat',
    hide: 'Ocultar o chat',
    close: 'Fechar o chat',
    expand: 'Ver só a conversa',
    history: 'Todas as conversas',
    resize: 'Redimensionar o chat',
  },
  it: {
    title: 'Chat',
    show: 'Mostra la chat',
    hide: 'Nascondi la chat',
    close: 'Chiudi la chat',
    expand: 'Solo chat',
    history: 'Tutte le conversazioni',
    resize: 'Ridimensiona la chat',
  },
  pl: {
    title: 'Czat',
    show: 'Pokaż czat',
    hide: 'Ukryj czat',
    close: 'Zamknij czat',
    expand: 'Pokaż tylko czat',
    history: 'Wszystkie rozmowy',
    resize: 'Zmień szerokość czatu',
  },
  cs: {
    title: 'Chat',
    show: 'Zobrazit chat',
    hide: 'Skrýt chat',
    close: 'Zavřít chat',
    expand: 'Zobrazit jen chat',
    history: 'Všechny konverzace',
    resize: 'Změnit šířku chatu',
  },
  nl: {
    title: 'Chat',
    show: 'Chat tonen',
    hide: 'Chat verbergen',
    close: 'Chat sluiten',
    expand: 'Alleen chat',
    history: 'Alle gesprekken',
    resize: 'Breedte van de chat aanpassen',
  },
  ms: {
    title: 'Sembang',
    show: 'Tunjukkan sembang',
    hide: 'Sembunyikan sembang',
    close: 'Tutup sembang',
    expand: 'Sembang sahaja',
    history: 'Semua perbualan',
    resize: 'Ubah lebar sembang',
  },
  he: {
    title: "צ'אט",
    show: "הצגת הצ'אט",
    hide: "הסתרת הצ'אט",
    close: "סגירת הצ'אט",
    expand: 'הצגת הצ׳אט בלבד',
    history: 'כל השיחות',
    resize: "שינוי רוחב הצ'אט",
  },
  hi: {
    title: 'चैट',
    show: 'चैट दिखाएँ',
    hide: 'चैट छिपाएँ',
    close: 'चैट बंद करें',
    expand: 'सिर्फ़ चैट दिखाएँ',
    history: 'सभी बातचीत',
    resize: 'चैट की चौड़ाई बदलें',
  },
  'zh-TW': {
    title: '對話',
    show: '顯示對話',
    hide: '隱藏對話',
    close: '關閉對話',
    expand: '只看對話',
    history: '對話清單',
    resize: '調整對話欄寬度',
  },
  vi: {
    title: 'Trò chuyện',
    show: 'Hiện cuộc trò chuyện',
    hide: 'Ẩn cuộc trò chuyện',
    close: 'Đóng cuộc trò chuyện',
    expand: 'Chỉ xem trò chuyện',
    history: 'Tất cả cuộc trò chuyện',
    resize: 'Đổi độ rộng khung trò chuyện',
  },
  tr: {
    title: 'Sohbet',
    show: 'Sohbeti göster',
    hide: 'Sohbeti gizle',
    close: 'Sohbeti kapat',
    expand: 'Yalnızca sohbet',
    history: 'Tüm sohbetler',
    resize: 'Sohbet genişliğini değiştir',
  },
  hu: {
    title: 'Csevegés',
    show: 'Csevegés megjelenítése',
    hide: 'Csevegés elrejtése',
    close: 'Csevegés bezárása',
    expand: 'Csak a csevegés',
    history: 'Összes beszélgetés',
    resize: 'Csevegés szélességének módosítása',
  },
}

export function chatColumnStrings(lang: Lang): ChatColumnStrings {
  return CHAT_COLUMN_STRINGS[lang] ?? CHAT_COLUMN_STRINGS.en
}
