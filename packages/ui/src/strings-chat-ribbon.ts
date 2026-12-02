import type { Lang } from '@genoffice/i18n'

/**
 * The Chat button in each editor's ribbon. The words match the shell's own
 * chat column toggle (apps/shell/src/renderer/src/chat-column/chat-column-strings.ts);
 * English is canonical and every language is listed so a missing one is a type error.
 */
export interface ChatRibbonStrings {
  /** the button's label under the icon */
  label: string
  /** tooltip while the chat column is closed */
  show: string
  /** tooltip while the chat column is open */
  hide: string
}

export const CHAT_RIBBON_STRINGS: Record<Lang, ChatRibbonStrings> = {
  zh: { label: '对话', show: '显示对话', hide: '隐藏对话' },
  en: { label: 'Chat', show: 'Show the chat', hide: 'Hide the chat' },
  ja: { label: 'チャット', show: 'チャットを表示', hide: 'チャットを隠す' },
  ko: { label: '채팅', show: '채팅 보기', hide: '채팅 숨기기' },
  fr: { label: 'Discussion', show: 'Afficher la discussion', hide: 'Masquer la discussion' },
  de: { label: 'Chat', show: 'Chat anzeigen', hide: 'Chat ausblenden' },
  es: { label: 'Chat', show: 'Mostrar el chat', hide: 'Ocultar el chat' },
  th: { label: 'แชท', show: 'แสดงแชท', hide: 'ซ่อนแชท' },
  id: { label: 'Obrolan', show: 'Tampilkan obrolan', hide: 'Sembunyikan obrolan' },
  ru: { label: 'Чат', show: 'Показать чат', hide: 'Скрыть чат' },
  ar: { label: 'الدردشة', show: 'إظهار الدردشة', hide: 'إخفاء الدردشة' },
  pt: { label: 'Chat', show: 'Mostrar o chat', hide: 'Ocultar o chat' },
  it: { label: 'Chat', show: 'Mostra la chat', hide: 'Nascondi la chat' },
  pl: { label: 'Czat', show: 'Pokaż czat', hide: 'Ukryj czat' },
  cs: { label: 'Chat', show: 'Zobrazit chat', hide: 'Skrýt chat' },
  nl: { label: 'Chat', show: 'Chat tonen', hide: 'Chat verbergen' },
  ms: { label: 'Sembang', show: 'Tunjukkan sembang', hide: 'Sembunyikan sembang' },
  he: { label: "צ'אט", show: "הצגת הצ'אט", hide: "הסתרת הצ'אט" },
  hi: { label: 'चैट', show: 'चैट दिखाएँ', hide: 'चैट छिपाएँ' },
  'zh-TW': { label: '對話', show: '顯示對話', hide: '隱藏對話' },
  vi: { label: 'Trò chuyện', show: 'Hiện cuộc trò chuyện', hide: 'Ẩn cuộc trò chuyện' },
  tr: { label: 'Sohbet', show: 'Sohbeti göster', hide: 'Sohbeti gizle' },
  hu: { label: 'Csevegés', show: 'Csevegés megjelenítése', hide: 'Csevegés elrejtése' },
}
