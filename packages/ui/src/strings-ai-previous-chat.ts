import type { Lang } from '@genoffice/i18n'

/**
 * Labels for the line an editor's AI panel shows when its path kept a
 * conversation from an earlier file (deleted or moved away outside the app,
 * then a different file appeared at the same path). All editors share them.
 */
export interface AiPreviousChatLabels {
  /** the one-line notice above the chat */
  notice: string
  /** button: show the earlier conversation */
  show: string
  /** button: hide it again */
  hide: string
  /** under the shown conversation: whose it is, and that the AI does not see it */
  shownNote: string
}

const EN: AiPreviousChatLabels = {
  notice: 'A previous conversation for a file with this name is available.',
  show: 'Show',
  hide: 'Hide',
  shownNote: 'This conversation belongs to an earlier file with this name. The AI does not see it.',
}

const KO: AiPreviousChatLabels = {
  notice: '같은 이름의 이전 파일에서 나눈 대화가 있습니다.',
  show: '보기',
  hide: '숨기기',
  shownNote: '같은 이름의 이전 파일에서 나눈 대화입니다. AI는 이 대화를 보지 않습니다.',
}

export const AI_PREVIOUS_CHAT_LABELS: Record<Lang, AiPreviousChatLabels> = {
  zh: {
    notice: '有一段同名旧文件的对话。',
    show: '显示',
    hide: '隐藏',
    shownNote: '这段对话属于之前的同名文件。AI 看不到它。',
  },
  en: EN,
  ja: {
    notice: '同じ名前の以前のファイルでの会話があります。',
    show: '表示',
    hide: '非表示',
    shownNote: 'この会話は同じ名前の以前のファイルのものです。AI はこの会話を参照しません。',
  },
  ko: KO,
  fr: {
    notice: 'Une conversation antérieure existe pour un fichier portant ce nom.',
    show: 'Afficher',
    hide: 'Masquer',
    shownNote:
      "Cette conversation appartient à un ancien fichier portant ce nom. L'IA ne la voit pas.",
  },
  de: {
    notice: 'Es gibt eine frühere Unterhaltung zu einer Datei mit diesem Namen.',
    show: 'Anzeigen',
    hide: 'Ausblenden',
    shownNote:
      'Diese Unterhaltung gehört zu einer früheren Datei mit diesem Namen. Die KI sieht sie nicht.',
  },
  es: {
    notice: 'Hay una conversación anterior de un archivo con este nombre.',
    show: 'Mostrar',
    hide: 'Ocultar',
    shownNote: 'Esta conversación pertenece a un archivo anterior con este nombre. La IA no la ve.',
  },
  th: {
    notice: 'มีบทสนทนาก่อนหน้าของไฟล์ที่ใช้ชื่อนี้',
    show: 'แสดง',
    hide: 'ซ่อน',
    shownNote: 'บทสนทนานี้เป็นของไฟล์ก่อนหน้าที่ใช้ชื่อเดียวกัน AI ไม่เห็นบทสนทนานี้',
  },
  id: {
    notice: 'Ada percakapan sebelumnya untuk berkas dengan nama ini.',
    show: 'Tampilkan',
    hide: 'Sembunyikan',
    shownNote: 'Percakapan ini milik berkas sebelumnya dengan nama yang sama. AI tidak melihatnya.',
  },
  ru: {
    notice: 'Есть прежний разговор для файла с таким именем.',
    show: 'Показать',
    hide: 'Скрыть',
    shownNote: 'Этот разговор относится к прежнему файлу с таким именем. ИИ его не видит.',
  },
  ar: {
    notice: 'توجد محادثة سابقة لملف بهذا الاسم.',
    show: 'إظهار',
    hide: 'إخفاء',
    shownNote: 'تخص هذه المحادثة ملفًا سابقًا بهذا الاسم. لا يراها الذكاء الاصطناعي.',
  },
  pt: {
    notice: 'Há uma conversa anterior de um arquivo com este nome.',
    show: 'Mostrar',
    hide: 'Ocultar',
    shownNote: 'Esta conversa pertence a um arquivo anterior com este nome. A IA não a vê.',
  },
  it: {
    notice: 'È disponibile una conversazione precedente per un file con questo nome.',
    show: 'Mostra',
    hide: 'Nascondi',
    shownNote:
      "Questa conversazione appartiene a un file precedente con questo nome. L'IA non la vede.",
  },
  pl: {
    notice: 'Jest wcześniejsza rozmowa dotycząca pliku o tej nazwie.',
    show: 'Pokaż',
    hide: 'Ukryj',
    shownNote: 'Ta rozmowa należy do wcześniejszego pliku o tej nazwie. AI jej nie widzi.',
  },
  cs: {
    notice: 'Je k dispozici dřívější konverzace k souboru s tímto názvem.',
    show: 'Zobrazit',
    hide: 'Skrýt',
    shownNote: 'Tato konverzace patří k dřívějšímu souboru s tímto názvem. AI ji nevidí.',
  },
  nl: {
    notice: 'Er is een eerder gesprek voor een bestand met deze naam.',
    show: 'Tonen',
    hide: 'Verbergen',
    shownNote: 'Dit gesprek hoort bij een eerder bestand met deze naam. De AI ziet het niet.',
  },
  ms: {
    notice: 'Terdapat perbualan terdahulu untuk fail dengan nama ini.',
    show: 'Tunjukkan',
    hide: 'Sembunyikan',
    shownNote: 'Perbualan ini milik fail terdahulu dengan nama yang sama. AI tidak melihatnya.',
  },
  he: {
    notice: 'קיימת שיחה קודמת עבור קובץ בשם הזה.',
    show: 'הצג',
    hide: 'הסתר',
    shownNote: 'השיחה הזו שייכת לקובץ קודם באותו שם. ה-AI לא רואה אותה.',
  },
  hi: {
    notice: 'इस नाम की एक पुरानी फ़ाइल की बातचीत उपलब्ध है।',
    show: 'दिखाएँ',
    hide: 'छिपाएँ',
    shownNote: 'यह बातचीत इसी नाम की एक पुरानी फ़ाइल की है। AI इसे नहीं देखता।',
  },
  'zh-TW': {
    notice: '有一段同名舊檔案的對話。',
    show: '顯示',
    hide: '隱藏',
    shownNote: '這段對話屬於先前的同名檔案。AI 看不到它。',
  },
  vi: {
    notice: 'Có một cuộc trò chuyện trước đây của tệp cùng tên.',
    show: 'Hiện',
    hide: 'Ẩn',
    shownNote: 'Cuộc trò chuyện này thuộc về một tệp trước đây cùng tên. AI không thấy nó.',
  },
  tr: {
    notice: 'Bu adı taşıyan bir dosyaya ait önceki bir sohbet var.',
    show: 'Göster',
    hide: 'Gizle',
    shownNote: 'Bu sohbet aynı adı taşıyan önceki bir dosyaya ait. AI bunu görmez.',
  },
  hu: {
    notice: 'Elérhető egy korábbi beszélgetés egy ilyen nevű fájlhoz.',
    show: 'Megjelenítés',
    hide: 'Elrejtés',
    shownNote: 'Ez a beszélgetés egy korábbi, azonos nevű fájlhoz tartozik. Az AI nem látja.',
  },
}
