import type { Lang } from '@genoffice/i18n'

/**
 * Home's chat: the Home view's greeting composer, which starts or continues an
 * Ask conversation (KbAskPanel's Home variant), the Featured templates strip
 * under it, and the activity chips of the chat's open_documents and ask_document_ai tools.
 */
/** the formats an answer's document buttons can make, in button order */
export type DocumentActionKind = 'docx' | 'xlsx' | 'pptx' | 'md' | 'html'

export interface ChatHomeStrings {
  /** composer placeholder and accessible name */
  unsavedFiles: string
  placeholder: string
  send: string
  stop: string
  /** send pressed with no usable AI model; the setup button follows */
  needsAi: string
  /** the sidebar item above Recent */
  nav: string
  /** the sidebar's conversation list under the main nav, and its first entry */
  chats: string
  newChat: string
  /** the templates strip under the Home composer */
  featured: string
  /** the strip's link to the full Templates view */
  seeAll: string
  /** the strip's category tabs: every kind, then one tab per kind */
  featuredAll: string
  featuredDocs: string
  featuredSheets: string
  featuredSlides: string
  /** accessible name of the category tab list */
  featuredTabs: string
  templatesHeading?: string
  browseAll?: string
  /** the blank card in a kind tab: "{prefix} {kind}" */
  newPrefix?: string
  /** an answer's document buttons: label, then the follow-up it sends (English fallback) */
  documentActions?: Readonly<Partial<Record<DocumentActionKind, { label: string; prompt: string }>>>
  /** label of the quick-create bar under the empty Home composer (English fallback) */
  quickCreate?: string
  /** chips under the composer: label, then the prompt it fills in */
  suggestions?: ReadonlyArray<{ ext: string; label: string; prompt: string }>
  /** confirm before switching chats while an answer runs (English fallback) */
  switchConfirm?: { title: string; body: string; confirm: string; cancel: string }
  /** the composer's permission mode pill, its menu and the approval card (English fallback) */
  permission?: ChatPermissionStrings
  /** activity chip while the chat opens documents in their editors */
  toolOpen: string
  /** activity chip while the chat has an open document's own AI change it */
  toolWork: string
}

/** the permission mode pill, its four modes and the inline approval card */
export interface ChatPermissionStrings {
  /** the pill's accessible name and the menu heading */
  title: string
  modes: Readonly<
    Record<'plan' | 'ask' | 'auto-edit' | 'full', { label: string; description: string }>
  >
  /** approval card headings: a document change, a web page read, another outside tool */
  approveEdit: string
  approveUrl: string
  approveTool: string
  allow: string
  always: string
  deny: string
  /** the answer of a Direct Route turn the user declined */
  declined: string
  /** a file dragged in from Folders or Recent that the chat may not read yet; {names} */
  dropUnreadable: string
}

export const CHAT_HOME_STRINGS: Record<Lang, ChatHomeStrings> = {
  zh: {
    unsavedFiles: '未保存的文件',
    placeholder: '今天要写点什么？',
    send: '发送',
    stop: '停止',
    needsAi: '连接一个模型后即可从一句话开始。',
    nav: '主页',
    chats: 'Chats',
    newChat: 'New chat',
    featured: '精选',
    seeAll: '查看全部',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: '正在打开文档',
    toolWork: '正在处理文档',
  },
  en: {
    unsavedFiles: 'Unsaved files',
    placeholder: 'Ask about a file or describe what to create…',
    templatesHeading: 'Start with a template',
    browseAll: 'Browse all',
    newPrefix: 'New',
    documentActions: {
      docx: {
        label: 'Make a Word doc',
        prompt: 'Turn your previous answer into a Word document.',
      },
      xlsx: { label: 'Make a sheet', prompt: 'Turn your previous answer into a spreadsheet.' },
      pptx: { label: 'Make slides', prompt: 'Turn your previous answer into a presentation.' },
      md: { label: 'Make Markdown', prompt: 'Turn your previous answer into a Markdown note.' },
      html: {
        label: 'Make an HTML page',
        prompt: 'Turn your previous answer into an HTML web page.',
      },
    },
    quickCreate: 'Quick create',
    suggestions: [
      { ext: 'pdf', label: 'Summarize a PDF', prompt: 'Summarize this PDF: ' },
      { ext: 'xlsx', label: 'Clean up a table', prompt: 'Clean up and format this spreadsheet: ' },
      { ext: 'docx', label: 'Polish a report', prompt: 'Polish the wording of this report: ' },
      { ext: 'pptx', label: 'Notes to slides', prompt: 'Turn these notes into a short deck: ' },
    ],
    send: 'Send',
    stop: 'Stop',
    needsAi: 'Connect a model to chat.',
    nav: 'Home',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Featured',
    seeAll: 'See all',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    switchConfirm: {
      title: 'Stop the current answer?',
      body: 'The answer in progress stops if you switch to another chat.',
      confirm: 'Stop and switch',
      cancel: 'Keep working',
    },
    permission: {
      title: 'Permissions',
      modes: {
        plan: { label: 'Plan', description: 'Read & plan only · never edits files' },
        ask: { label: 'Ask', description: 'Ask before document edits & external actions' },
        'auto-edit': {
          label: 'Auto-edit',
          description: 'Edit documents automatically · ask for external URLs',
        },
        full: { label: 'Full auto', description: 'Run edits & tools without confirmation prompts' },
      },
      approveEdit: 'Allow this document change?',
      approveUrl: 'Allow reading this web page?',
      approveTool: 'Allow this outside tool?',
      allow: 'Allow',
      always: 'Always allow in this chat',
      deny: 'Deny',
      declined: 'You declined the change, so nothing was edited.',
      dropUnreadable:
        'The chat can read only starred files dragged from Folders or Recent. Star {names}, or drop it from your file manager.',
    },
    toolOpen: 'Opening documents',
    toolWork: 'Working on documents',
  },
  ja: {
    unsavedFiles: '未保存のファイル',
    placeholder: '今日は何を書きましょうか？',
    send: '送信',
    stop: '停止',
    needsAi: 'モデルを接続すると、依頼から始められます。',
    nav: 'ホーム',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'おすすめ',
    seeAll: 'すべて表示',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: '文書を開いています',
    toolWork: '文書を編集しています',
  },
  ko: {
    unsavedFiles: '저장하지 않은 파일',
    placeholder: '파일에 대해 묻거나 만들 내용을 적어 주세요…',
    templatesHeading: '템플릿으로 시작하기',
    browseAll: '전체 보기',
    newPrefix: '새',
    documentActions: {
      docx: { label: 'Word로 만들기', prompt: '방금 답변을 Word 문서로 만들어 줘.' },
      xlsx: { label: '시트로 만들기', prompt: '방금 답변을 스프레드시트로 만들어 줘.' },
      pptx: { label: '슬라이드로 만들기', prompt: '방금 답변을 프레젠테이션으로 만들어 줘.' },
      md: { label: 'Markdown으로 만들기', prompt: '방금 답변을 Markdown 문서로 만들어 줘.' },
      html: { label: 'HTML로 만들기', prompt: '방금 답변을 HTML 웹페이지로 만들어 줘.' },
    },
    quickCreate: '바로 만들기',
    suggestions: [
      { ext: 'pdf', label: 'PDF 요약', prompt: '이 PDF를 요약해 줘: ' },
      { ext: 'xlsx', label: '표 정리', prompt: '이 표를 깔끔하게 정리해 줘: ' },
      { ext: 'docx', label: '보고서 다듬기', prompt: '이 보고서 문장을 다듬어 줘: ' },
      { ext: 'pptx', label: '메모를 발표 자료로', prompt: '이 메모를 짧은 발표 자료로 바꿔 줘: ' },
    ],
    send: '보내기',
    stop: '중지',
    needsAi: '채팅에 사용할 모델을 연결하세요.',
    nav: '홈',
    chats: '대화',
    newChat: '새 대화',
    featured: '추천',
    seeAll: '모두 보기',
    featuredAll: '전체',
    featuredDocs: '문서',
    featuredSheets: '스프레드시트',
    featuredSlides: '프레젠테이션',
    featuredTabs: '템플릿 종류',
    switchConfirm: {
      title: '진행 중인 답변을 멈출까요?',
      body: '다른 대화로 바꾸면 진행 중인 답변이 멈춥니다.',
      confirm: '멈추고 바꾸기',
      cancel: '계속 진행',
    },
    permission: {
      title: '권한',
      modes: {
        plan: { label: '계획만', description: '읽기·계획 전용 · 문서를 수정하지 않음' },
        ask: { label: '묻고 실행', description: '문서 생성·편집과 외부 요청 전 확인' },
        'auto-edit': { label: '자동 편집', description: '문서 편집은 바로 · 외부 연결만 확인' },
        full: { label: '모두 허용', description: '확인 없이 바로 실행' },
      },
      approveEdit: '이 문서 변경을 허용할까요?',
      approveUrl: '이 웹 페이지를 읽어도 될까요?',
      approveTool: '이 외부 도구를 허용할까요?',
      allow: '허용',
      always: '이 대화에서 항상 허용',
      deny: '거부',
      declined: '변경을 거부해서 아무것도 수정하지 않았어요.',
      dropUnreadable:
        '폴더·최근 항목에서 끌어온 파일은 별표한 파일만 읽을 수 있어요. {names}에 별표하거나 파일 관리자에서 끌어다 놓아 주세요.',
    },
    toolOpen: '문서 여는 중',
    toolWork: '문서 작업 중',
  },
  fr: {
    unsavedFiles: 'Fichiers non enregistrés',
    placeholder: "Qu'allons-nous écrire aujourd'hui ?",
    send: 'Envoyer',
    stop: 'Arrêter',
    needsAi: 'Connectez un modèle pour partir d’une simple demande.',
    nav: 'Accueil',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'À la une',
    seeAll: 'Tout voir',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Ouverture des documents',
    toolWork: 'Modification des documents',
  },
  de: {
    unsavedFiles: 'Ungespeicherte Dateien',
    placeholder: 'Was schreiben wir heute?',
    send: 'Senden',
    stop: 'Stoppen',
    needsAi: 'Verbinden Sie ein Modell, um mit einer Anfrage zu beginnen.',
    nav: 'Start',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Empfohlen',
    seeAll: 'Alle anzeigen',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Dokumente werden geöffnet',
    toolWork: 'Dokumente werden bearbeitet',
  },
  es: {
    unsavedFiles: 'Archivos sin guardar',
    placeholder: '¿Qué escribimos hoy?',
    send: 'Enviar',
    stop: 'Detener',
    needsAi: 'Conecta un modelo para empezar desde una petición.',
    nav: 'Inicio',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Destacadas',
    seeAll: 'Ver todo',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Abriendo documentos',
    toolWork: 'Editando documentos',
  },
  th: {
    unsavedFiles: 'ไฟล์ที่ยังไม่ได้บันทึก',
    placeholder: 'วันนี้จะเขียนอะไรดี?',
    send: 'ส่ง',
    stop: 'หยุด',
    needsAi: 'เชื่อมต่อโมเดลเพื่อเริ่มจากคำขอ',
    nav: 'หน้าแรก',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'แนะนำ',
    seeAll: 'ดูทั้งหมด',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'กำลังเปิดเอกสาร',
    toolWork: 'กำลังแก้ไขเอกสาร',
  },
  id: {
    unsavedFiles: 'File yang belum disimpan',
    placeholder: 'Mau menulis apa hari ini?',
    send: 'Kirim',
    stop: 'Hentikan',
    needsAi: 'Hubungkan model untuk memulai dari sebuah permintaan.',
    nav: 'Beranda',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Unggulan',
    seeAll: 'Lihat semua',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Membuka dokumen',
    toolWork: 'Menyunting dokumen',
  },
  ru: {
    unsavedFiles: 'Несохранённые файлы',
    placeholder: 'Что напишем сегодня?',
    send: 'Отправить',
    stop: 'Остановить',
    needsAi: 'Подключите модель, чтобы начать с запроса.',
    nav: 'Главная',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Избранные',
    seeAll: 'Показать все',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Открываю документы',
    toolWork: 'Редактирую документы',
  },
  ar: {
    unsavedFiles: 'ملفات غير محفوظة',
    placeholder: 'ماذا نكتب اليوم؟',
    send: 'إرسال',
    stop: 'إيقاف',
    needsAi: 'اربط نموذجًا لتبدأ من طلب.',
    nav: 'الرئيسية',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'مميزة',
    seeAll: 'عرض الكل',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'جارٍ فتح المستندات',
    toolWork: 'جارٍ تعديل المستندات',
  },
  pt: {
    unsavedFiles: 'Arquivos não salvos',
    placeholder: 'O que vamos escrever hoje?',
    send: 'Enviar',
    stop: 'Parar',
    needsAi: 'Conecte um modelo para começar a partir de um pedido.',
    nav: 'Início',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Em destaque',
    seeAll: 'Ver tudo',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Abrindo documentos',
    toolWork: 'Editando documentos',
  },
  it: {
    unsavedFiles: 'File non salvati',
    placeholder: 'Cosa scriviamo oggi?',
    send: 'Invia',
    stop: 'Interrompi',
    needsAi: 'Collega un modello per partire da una richiesta.',
    nav: 'Home',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'In evidenza',
    seeAll: 'Vedi tutti',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Apertura dei documenti',
    toolWork: 'Modifica dei documenti',
  },
  pl: {
    unsavedFiles: 'Niezapisane pliki',
    placeholder: 'Co dziś napiszemy?',
    send: 'Wyślij',
    stop: 'Zatrzymaj',
    needsAi: 'Połącz model, aby zacząć od prośby.',
    nav: 'Start',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Polecane',
    seeAll: 'Pokaż wszystkie',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Otwieranie dokumentów',
    toolWork: 'Edytowanie dokumentów',
  },
  cs: {
    unsavedFiles: 'Neuložené soubory',
    placeholder: 'Co dnes napíšeme?',
    send: 'Odeslat',
    stop: 'Zastavit',
    needsAi: 'Připojte model a začněte jedním požadavkem.',
    nav: 'Domů',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Doporučené',
    seeAll: 'Zobrazit vše',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Otevírám dokumenty',
    toolWork: 'Upravuji dokumenty',
  },
  nl: {
    unsavedFiles: 'Niet-opgeslagen bestanden',
    placeholder: 'Wat gaan we vandaag schrijven?',
    send: 'Versturen',
    stop: 'Stoppen',
    needsAi: 'Koppel een model om met een verzoek te beginnen.',
    nav: 'Start',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Uitgelicht',
    seeAll: 'Alles bekijken',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Documenten openen',
    toolWork: 'Documenten bewerken',
  },
  ms: {
    unsavedFiles: 'Fail belum disimpan',
    placeholder: 'Apa yang kita tulis hari ini?',
    send: 'Hantar',
    stop: 'Henti',
    needsAi: 'Sambungkan model untuk bermula daripada permintaan.',
    nav: 'Laman utama',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Pilihan',
    seeAll: 'Lihat semua',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Membuka dokumen',
    toolWork: 'Menyunting dokumen',
  },
  he: {
    unsavedFiles: 'קבצים שלא נשמרו',
    placeholder: 'מה נכתוב היום?',
    send: 'שליחה',
    stop: 'עצירה',
    needsAi: 'חברו מודל כדי להתחיל מבקשה.',
    nav: 'בית',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'מומלצות',
    seeAll: 'הצג הכול',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'פותח מסמכים',
    toolWork: 'עורך מסמכים',
  },
  hi: {
    unsavedFiles: 'सहेजी न गई फ़ाइलें',
    placeholder: 'आज क्या लिखें?',
    send: 'भेजें',
    stop: 'रोकें',
    needsAi: 'अनुरोध से शुरू करने के लिए कोई मॉडल कनेक्ट करें।',
    nav: 'होम',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'चुनिंदा',
    seeAll: 'सभी देखें',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'दस्तावेज़ खोले जा रहे हैं',
    toolWork: 'दस्तावेज़ संपादित किए जा रहे हैं',
  },
  'zh-TW': {
    unsavedFiles: '未儲存的檔案',
    placeholder: '今天要寫些什麼？',
    send: '傳送',
    stop: '停止',
    needsAi: '連接模型後即可從一句話開始。',
    nav: '首頁',
    chats: 'Chats',
    newChat: 'New chat',
    featured: '精選',
    seeAll: '查看全部',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: '正在開啟文件',
    toolWork: '正在處理文件',
  },
  vi: {
    unsavedFiles: 'Tệp chưa lưu',
    placeholder: 'Hôm nay mình viết gì nhỉ?',
    send: 'Gửi',
    stop: 'Dừng',
    needsAi: 'Kết nối một mô hình để bắt đầu từ một yêu cầu.',
    nav: 'Trang chủ',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Nổi bật',
    seeAll: 'Xem tất cả',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Đang mở tài liệu',
    toolWork: 'Đang chỉnh sửa tài liệu',
  },
  tr: {
    unsavedFiles: 'Kaydedilmemiş dosyalar',
    placeholder: 'Bugün ne yazalım?',
    send: 'Gönder',
    stop: 'Durdur',
    needsAi: 'Bir istekle başlamak için bir model bağlayın.',
    nav: 'Ana sayfa',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Öne çıkanlar',
    seeAll: 'Tümünü gör',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Belgeler açılıyor',
    toolWork: 'Belgeler düzenleniyor',
  },
  hu: {
    unsavedFiles: 'Nem mentett fájlok',
    placeholder: 'Mit írjunk ma?',
    send: 'Küldés',
    stop: 'Leállítás',
    needsAi: 'Kapcsoljon be egy modellt, hogy egy kéréssel kezdhessen.',
    nav: 'Kezdőlap',
    chats: 'Chats',
    newChat: 'New chat',
    featured: 'Kiemelt',
    seeAll: 'Az összes',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    toolOpen: 'Dokumentumok megnyitása',
    toolWork: 'Dokumentumok szerkesztése',
  },
}

/**
 * One document button's label and follow-up in `lang`; a locale that lacks
 * the block, or just this format, falls back to English kind by kind.
 */
export function documentActionFor(
  lang: Lang,
  kind: DocumentActionKind,
): { label: string; prompt: string } {
  return (
    CHAT_HOME_STRINGS[lang]?.documentActions?.[kind] ?? CHAT_HOME_STRINGS.en.documentActions![kind]!
  )
}
