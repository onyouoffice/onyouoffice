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
  suggestions: ReadonlyArray<{ ext: string; label: string; prompt: string }>
  /** confirm before switching chats while an answer runs */
  switchConfirm: { title: string; body: string; confirm: string; cancel: string }
  /** the composer's permission mode pill, its menu and the approval card */
  permission: ChatPermissionStrings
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
    chats: '聊天',
    newChat: '新建聊天',
    featured: '精选',
    seeAll: '查看全部',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: '总结 PDF', prompt: '请总结这份 PDF。 ' },
      { ext: 'xlsx', label: '整理表格', prompt: '请整理这份电子表格并设置格式。 ' },
      { ext: 'docx', label: '润色报告', prompt: '请润色这份报告的文字。 ' },
      { ext: 'pptx', label: '笔记转幻灯片', prompt: '请把这些笔记整理成简短的演示文稿。 ' },
    ],
    switchConfirm: {
      title: '停止当前回答？',
      body: '切换聊天会停止正在生成的回答。',
      confirm: '停止并切换',
      cancel: '继续生成',
    },
    permission: {
      title: '权限',
      modes: {
        plan: { label: '规划', description: '仅读取和规划，不编辑文件' },
        ask: { label: '先询问', description: '编辑文档和执行外部操作前询问' },
        'auto-edit': { label: '自动编辑', description: '自动编辑文档，访问外部网址前询问' },
        full: { label: '全自动', description: '编辑和使用工具时无需确认' },
      },
      approveEdit: '允许更改此文档？',
      approveUrl: '允许读取此网页？',
      approveTool: '允许使用此外部工具？',
      allow: '允许',
      always: '在此聊天中始终允许',
      deny: '拒绝',
      declined: '你拒绝了更改，文件未被修改。',
      dropUnreadable:
        '从文件夹或最近使用中拖入的文件必须先加星标。请为 {names} 加星标，或从文件管理器拖入。',
    },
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
    chats: 'チャット',
    newChat: '新しいチャット',
    featured: 'おすすめ',
    seeAll: 'すべて表示',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'PDF を要約', prompt: 'この PDF を要約してください。 ' },
      { ext: 'xlsx', label: '表を整理', prompt: 'この表を整理し、書式を整えてください。 ' },
      { ext: 'docx', label: '報告書を推敲', prompt: 'この報告書の表現を整えてください。 ' },
      {
        ext: 'pptx',
        label: 'メモをスライドに',
        prompt: 'このメモから短いプレゼンテーションを作ってください。 ',
      },
    ],
    switchConfirm: {
      title: '現在の回答を停止しますか？',
      body: '別のチャットに切り替えると、回答の生成が停止します。',
      confirm: '停止して切り替える',
      cancel: '続ける',
    },
    permission: {
      title: '権限',
      modes: {
        plan: { label: '計画', description: '読み取りと計画のみ。ファイルは編集しません' },
        ask: { label: '確認する', description: '文書の編集や外部操作の前に確認します' },
        'auto-edit': {
          label: '自動編集',
          description: '文書は自動編集し、外部 URL へのアクセスは確認します',
        },
        full: { label: '全自動', description: '確認なしで編集やツールの実行を行います' },
      },
      approveEdit: 'この文書の変更を許可しますか？',
      approveUrl: 'このウェブページの読み取りを許可しますか？',
      approveTool: 'この外部ツールを許可しますか？',
      allow: '許可',
      always: 'このチャットでは常に許可',
      deny: '拒否',
      declined: '変更を拒否したため、編集されていません。',
      dropUnreadable:
        'フォルダーや最近使った項目からドラッグしたファイルは、スター付きのものだけを読み取れます。{names} にスターを付けるか、ファイルマネージャーからドラッグしてください。',
    },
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
    chats: 'Discussions',
    newChat: 'Nouvelle discussion',
    featured: 'À la une',
    seeAll: 'Tout voir',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Résumer un PDF', prompt: 'Résume ce PDF. ' },
      {
        ext: 'xlsx',
        label: 'Organiser un tableau',
        prompt: 'Organise et mets en forme ce tableau. ',
      },
      {
        ext: 'docx',
        label: 'Améliorer un rapport',
        prompt: 'Améliore la rédaction de ce rapport. ',
      },
      {
        ext: 'pptx',
        label: 'Des notes aux diapos',
        prompt: 'Crée une courte présentation à partir de ces notes. ',
      },
    ],
    switchConfirm: {
      title: 'Arrêter la réponse en cours ?',
      body: 'Changer de discussion interrompt la réponse en cours.',
      confirm: 'Arrêter et changer',
      cancel: 'Continuer',
    },
    permission: {
      title: 'Autorisations',
      modes: {
        plan: {
          label: 'Planifier',
          description: 'Lecture et planification seules, sans modifier les fichiers',
        },
        ask: {
          label: 'Demander',
          description: 'Demander avant les modifications et les actions externes',
        },
        'auto-edit': {
          label: 'Édition auto',
          description:
            'Modifier les documents automatiquement et demander avant d’ouvrir une URL externe',
        },
        full: {
          label: 'Tout automatiser',
          description: 'Modifier et utiliser les outils sans confirmation',
        },
      },
      approveEdit: 'Autoriser cette modification du document ?',
      approveUrl: 'Autoriser la lecture de cette page web ?',
      approveTool: 'Autoriser cet outil externe ?',
      allow: 'Autoriser',
      always: 'Toujours autoriser dans cette discussion',
      deny: 'Refuser',
      declined: 'Vous avez refusé. Aucune modification n’a été effectuée.',
      dropUnreadable:
        'La discussion ne peut lire que les favoris déposés depuis Dossiers ou Récents. Ajoutez {names} aux favoris ou déposez ces fichiers depuis le gestionnaire de fichiers.',
    },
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
    newChat: 'Neuer Chat',
    featured: 'Empfohlen',
    seeAll: 'Alle anzeigen',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'PDF zusammenfassen', prompt: 'Fasse diese PDF zusammen. ' },
      { ext: 'xlsx', label: 'Tabelle ordnen', prompt: 'Ordne und formatiere diese Tabelle. ' },
      {
        ext: 'docx',
        label: 'Bericht verbessern',
        prompt: 'Überarbeite die Formulierungen in diesem Bericht. ',
      },
      {
        ext: 'pptx',
        label: 'Notizen als Folien',
        prompt: 'Erstelle aus diesen Notizen eine kurze Präsentation. ',
      },
    ],
    switchConfirm: {
      title: 'Aktuelle Antwort stoppen?',
      body: 'Wenn du den Chat wechselst, wird die aktuelle Antwort gestoppt.',
      confirm: 'Stoppen und wechseln',
      cancel: 'Weiterarbeiten',
    },
    permission: {
      title: 'Berechtigungen',
      modes: {
        plan: {
          label: 'Planen',
          description: 'Nur lesen und planen. Dateien bleiben unverändert.',
        },
        ask: {
          label: 'Nachfragen',
          description: 'Vor Änderungen und externen Aktionen nachfragen',
        },
        'auto-edit': {
          label: 'Auto-Bearbeitung',
          description: 'Dokumente automatisch bearbeiten, vor externen URLs nachfragen',
        },
        full: {
          label: 'Vollautomatisch',
          description: 'Änderungen und Tools ohne Rückfrage ausführen',
        },
      },
      approveEdit: 'Diese Änderung am Dokument erlauben?',
      approveUrl: 'Lesen dieser Webseite erlauben?',
      approveTool: 'Dieses externe Tool erlauben?',
      allow: 'Erlauben',
      always: 'In diesem Chat immer erlauben',
      deny: 'Ablehnen',
      declined: 'Du hast abgelehnt. Es wurde nichts geändert.',
      dropUnreadable:
        'Aus Ordnern oder zuletzt verwendeten Dateien kann der Chat nur mit Stern markierte Dateien lesen. Markiere {names} mit einem Stern oder ziehe die Dateien aus dem Dateimanager hierher.',
    },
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
    newChat: 'Nuevo chat',
    featured: 'Destacadas',
    seeAll: 'Ver todo',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Resumir un PDF', prompt: 'Resume este PDF. ' },
      {
        ext: 'xlsx',
        label: 'Ordenar una tabla',
        prompt: 'Organiza esta hoja de cálculo y dale formato. ',
      },
      { ext: 'docx', label: 'Mejorar un informe', prompt: 'Mejora la redacción de este informe. ' },
      {
        ext: 'pptx',
        label: 'De notas a diapositivas',
        prompt: 'Convierte estas notas en una presentación breve. ',
      },
    ],
    switchConfirm: {
      title: '¿Detener la respuesta actual?',
      body: 'Si cambias de chat, se detendrá la respuesta en curso.',
      confirm: 'Detener y cambiar',
      cancel: 'Continuar',
    },
    permission: {
      title: 'Permisos',
      modes: {
        plan: { label: 'Planificar', description: 'Solo lee y planifica, sin editar archivos' },
        ask: {
          label: 'Preguntar',
          description: 'Pregunta antes de editar documentos o realizar acciones externas',
        },
        'auto-edit': {
          label: 'Edición auto.',
          description:
            'Edita documentos automáticamente y pregunta antes de acceder a URL externas',
        },
        full: {
          label: 'Automático',
          description: 'Edita y usa herramientas sin pedir confirmación',
        },
      },
      approveEdit: '¿Permitir este cambio en el documento?',
      approveUrl: '¿Permitir la lectura de esta página web?',
      approveTool: '¿Permitir esta herramienta externa?',
      allow: 'Permitir',
      always: 'Permitir siempre en este chat',
      deny: 'Denegar',
      declined: 'Has rechazado el cambio. No se ha editado nada.',
      dropUnreadable:
        'De las carpetas o los archivos recientes, el chat solo puede leer los que tengan estrella. Marca {names} con una estrella o arrástralos desde el gestor de archivos.',
    },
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
    chats: 'แชต',
    newChat: 'แชตใหม่',
    featured: 'แนะนำ',
    seeAll: 'ดูทั้งหมด',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'สรุป PDF', prompt: 'สรุปไฟล์ PDF นี้ ' },
      { ext: 'xlsx', label: 'จัดตาราง', prompt: 'จัดระเบียบและจัดรูปแบบสเปรดชีตนี้ ' },
      { ext: 'docx', label: 'ปรับปรุงรายงาน', prompt: 'ปรับถ้อยคำในรายงานนี้ให้อ่านง่ายขึ้น ' },
      {
        ext: 'pptx',
        label: 'เปลี่ยนโน้ตเป็นสไลด์',
        prompt: 'สร้างงานนำเสนอสั้น ๆ จากโน้ตเหล่านี้ ',
      },
    ],
    switchConfirm: {
      title: 'หยุดคำตอบปัจจุบันไหม',
      body: 'หากเปลี่ยนแชต คำตอบที่กำลังสร้างจะหยุดลง',
      confirm: 'หยุดแล้วเปลี่ยนแชต',
      cancel: 'ทำงานต่อ',
    },
    permission: {
      title: 'สิทธิ์',
      modes: {
        plan: { label: 'วางแผน', description: 'อ่านและวางแผนเท่านั้น ไม่แก้ไขไฟล์' },
        ask: { label: 'ถามก่อน', description: 'ถามก่อนแก้ไขเอกสารหรือทำงานภายนอก' },
        'auto-edit': {
          label: 'แก้ไขอัตโนมัติ',
          description: 'แก้ไขเอกสารอัตโนมัติ ถามก่อนเปิดลิงก์ภายนอก',
        },
        full: { label: 'อัตโนมัติทั้งหมด', description: 'แก้ไขและใช้เครื่องมือโดยไม่ต้องยืนยัน' },
      },
      approveEdit: 'อนุญาตให้แก้ไขเอกสารตามนี้ไหม',
      approveUrl: 'อนุญาตให้อ่านหน้าเว็บนี้ไหม',
      approveTool: 'อนุญาตให้ใช้เครื่องมือภายนอกนี้ไหม',
      allow: 'อนุญาต',
      always: 'อนุญาตเสมอในแชตนี้',
      deny: 'ปฏิเสธ',
      declined: 'คุณปฏิเสธการแก้ไข จึงไม่มีการเปลี่ยนแปลง',
      dropUnreadable:
        'แชตอ่านได้เฉพาะไฟล์ที่ติดดาวไว้ในโฟลเดอร์หรือรายการล่าสุด โปรดติดดาวให้ {names} หรือลากไฟล์จากตัวจัดการไฟล์มาที่นี่',
    },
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
    chats: 'Percakapan',
    newChat: 'Percakapan baru',
    featured: 'Unggulan',
    seeAll: 'Lihat semua',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Ringkas PDF', prompt: 'Ringkas PDF ini. ' },
      { ext: 'xlsx', label: 'Rapikan tabel', prompt: 'Rapikan dan format lembar kerja ini. ' },
      { ext: 'docx', label: 'Perbaiki laporan', prompt: 'Perbaiki bahasa dalam laporan ini. ' },
      {
        ext: 'pptx',
        label: 'Catatan jadi slide',
        prompt: 'Buat presentasi singkat dari catatan ini. ',
      },
    ],
    switchConfirm: {
      title: 'Hentikan jawaban saat ini?',
      body: 'Beralih ke percakapan lain akan menghentikan jawaban yang sedang dibuat.',
      confirm: 'Hentikan dan beralih',
      cancel: 'Lanjutkan',
    },
    permission: {
      title: 'Izin',
      modes: {
        plan: {
          label: 'Rencana',
          description: 'Hanya membaca dan menyusun rencana tanpa mengubah berkas',
        },
        ask: {
          label: 'Tanya dulu',
          description: 'Minta izin sebelum menyunting dokumen atau melakukan tindakan eksternal',
        },
        'auto-edit': {
          label: 'Edit otomatis',
          description: 'Edit dokumen otomatis dan minta izin sebelum membuka tautan eksternal',
        },
        full: {
          label: 'Otomatis penuh',
          description: 'Edit dan jalankan alat tanpa meminta konfirmasi',
        },
      },
      approveEdit: 'Izinkan perubahan dokumen ini?',
      approveUrl: 'Izinkan pembacaan halaman web ini?',
      approveTool: 'Izinkan alat eksternal ini?',
      allow: 'Izinkan',
      always: 'Selalu izinkan di percakapan ini',
      deny: 'Tolak',
      declined: 'Anda menolak. Tidak ada perubahan yang dibuat.',
      dropUnreadable:
        'Dari folder atau berkas terbaru, percakapan hanya bisa membaca berkas berbintang. Beri bintang pada {names} atau seret berkas ke sini dari pengelola berkas.',
    },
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
    chats: 'Чаты',
    newChat: 'Новый чат',
    featured: 'Избранные',
    seeAll: 'Показать все',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Сводка по PDF', prompt: 'Кратко изложи содержание этого PDF. ' },
      {
        ext: 'xlsx',
        label: 'Привести таблицу в порядок',
        prompt: 'Упорядочь данные и оформи таблицу. ',
      },
      { ext: 'docx', label: 'Улучшить отчёт', prompt: 'Отредактируй текст отчёта. ' },
      {
        ext: 'pptx',
        label: 'Из заметок в слайды',
        prompt: 'Создай короткую презентацию по этим заметкам. ',
      },
    ],
    switchConfirm: {
      title: 'Остановить текущий ответ?',
      body: 'При переходе в другой чат создание ответа остановится.',
      confirm: 'Остановить и перейти',
      cancel: 'Продолжить',
    },
    permission: {
      title: 'Разрешения',
      modes: {
        plan: { label: 'План', description: 'Только чтение и планирование без изменения файлов' },
        ask: {
          label: 'Спрашивать',
          description: 'Запрашивать разрешение на правки и внешние действия',
        },
        'auto-edit': {
          label: 'Автоправки',
          description: 'Править документы автоматически, запрашивать доступ к внешним адресам',
        },
        full: {
          label: 'Полный автомат',
          description: 'Править и запускать инструменты без подтверждения',
        },
      },
      approveEdit: 'Разрешить это изменение документа?',
      approveUrl: 'Разрешить чтение этой веб-страницы?',
      approveTool: 'Разрешить этот внешний инструмент?',
      allow: 'Разрешить',
      always: 'Всегда разрешать в этом чате',
      deny: 'Отклонить',
      declined: 'Вы отклонили правку. Изменений нет.',
      dropUnreadable:
        'Из папок и недавних файлов чату доступны только перетащенные файлы со звёздочкой. Отметьте {names} или перетащите их из файлового менеджера.',
    },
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
    chats: 'المحادثات',
    newChat: 'محادثة جديدة',
    featured: 'مميزة',
    seeAll: 'عرض الكل',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'تلخيص ملف PDF', prompt: 'لخّص ملف PDF هذا. ' },
      { ext: 'xlsx', label: 'ترتيب جدول', prompt: 'رتّب جدول البيانات هذا ونسّقه. ' },
      { ext: 'docx', label: 'تحسين تقرير', prompt: 'حسّن صياغة هذا التقرير. ' },
      {
        ext: 'pptx',
        label: 'تحويل الملاحظات إلى شرائح',
        prompt: 'أنشئ عرضًا تقديميًا قصيرًا من هذه الملاحظات. ',
      },
    ],
    switchConfirm: {
      title: 'هل تريد إيقاف الرد الحالي؟',
      body: 'سيؤدي الانتقال إلى محادثة أخرى إلى إيقاف الرد الجاري.',
      confirm: 'إيقاف وانتقال',
      cancel: 'متابعة العمل',
    },
    permission: {
      title: 'الأذونات',
      modes: {
        plan: { label: 'تخطيط', description: 'القراءة والتخطيط فقط دون تعديل الملفات' },
        ask: {
          label: 'طلب الإذن',
          description: 'اطلب الإذن قبل تعديل المستندات أو تنفيذ إجراءات خارجية',
        },
        'auto-edit': {
          label: 'تعديل تلقائي',
          description: 'عدّل المستندات تلقائيًا واطلب الإذن قبل فتح الروابط الخارجية',
        },
        full: {
          label: 'تلقائي بالكامل',
          description: 'نفّذ التعديلات وشغّل الأدوات دون طلب تأكيد',
        },
      },
      approveEdit: 'هل تسمح بهذا التغيير في المستند؟',
      approveUrl: 'هل تسمح بقراءة صفحة الويب هذه؟',
      approveTool: 'هل تسمح باستخدام هذه الأداة الخارجية؟',
      allow: 'سماح',
      always: 'السماح دائمًا في هذه المحادثة',
      deny: 'رفض',
      declined: 'لقد رفضت التغيير، فبقي المستند كما هو.',
      dropUnreadable:
        'يمكن للمحادثة قراءة الملفات المميزة بنجمة فقط من المجلدات أو الملفات الأخيرة. أضف نجمة إلى {names} أو اسحب الملفات من مدير الملفات إلى هنا.',
    },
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
    chats: 'Conversas',
    newChat: 'Nova conversa',
    featured: 'Em destaque',
    seeAll: 'Ver tudo',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Resumir PDF', prompt: 'Resuma este PDF. ' },
      { ext: 'xlsx', label: 'Organizar tabela', prompt: 'Organize e formate esta planilha. ' },
      { ext: 'docx', label: 'Revisar relatório', prompt: 'Melhore o texto deste relatório. ' },
      {
        ext: 'pptx',
        label: 'De notas a slides',
        prompt: 'Crie uma apresentação curta com estas notas. ',
      },
    ],
    switchConfirm: {
      title: 'Parar a resposta atual?',
      body: 'Mudar de conversa interrompe a resposta em andamento.',
      confirm: 'Parar e mudar',
      cancel: 'Continuar',
    },
    permission: {
      title: 'Permissões',
      modes: {
        plan: { label: 'Planejar', description: 'Apenas lê e planeja, sem editar arquivos' },
        ask: {
          label: 'Perguntar',
          description: 'Pergunta antes de editar documentos ou executar ações externas',
        },
        'auto-edit': {
          label: 'Edição auto.',
          description: 'Edita documentos automaticamente e pergunta antes de acessar URLs externas',
        },
        full: { label: 'Automático', description: 'Edita e usa ferramentas sem pedir confirmação' },
      },
      approveEdit: 'Permitir esta alteração no documento?',
      approveUrl: 'Permitir a leitura desta página da web?',
      approveTool: 'Permitir esta ferramenta externa?',
      allow: 'Permitir',
      always: 'Sempre permitir nesta conversa',
      deny: 'Negar',
      declined: 'Você recusou a alteração. Nada foi editado.',
      dropUnreadable:
        'Entre os arquivos arrastados de Pastas ou Recentes, a conversa só pode ler os favoritos. Marque {names} com uma estrela ou arraste do gerenciador de arquivos.',
    },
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
    chats: 'Chat',
    newChat: 'Nuova chat',
    featured: 'In evidenza',
    seeAll: 'Vedi tutti',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Riassumi PDF', prompt: 'Riassumi questo PDF. ' },
      {
        ext: 'xlsx',
        label: 'Riordina tabella',
        prompt: 'Riordina e formatta questo foglio di calcolo. ',
      },
      {
        ext: 'docx',
        label: 'Migliora relazione',
        prompt: 'Migliora il testo di questa relazione. ',
      },
      {
        ext: 'pptx',
        label: 'Da appunti a slide',
        prompt: 'Crea una breve presentazione da questi appunti. ',
      },
    ],
    switchConfirm: {
      title: 'Interrompere la risposta?',
      body: 'Cambiando chat interrompi la risposta in corso.',
      confirm: 'Interrompi e cambia',
      cancel: 'Continua',
    },
    permission: {
      title: 'Autorizzazioni',
      modes: {
        plan: { label: 'Pianifica', description: 'Legge e pianifica senza modificare file' },
        ask: {
          label: 'Chiedi',
          description: 'Chiede prima di modificare documenti o eseguire azioni esterne',
        },
        'auto-edit': {
          label: 'Modifica auto',
          description: 'Modifica i documenti in automatico e chiede prima di aprire URL esterni',
        },
        full: { label: 'Automatico', description: 'Modifica e usa gli strumenti senza conferma' },
      },
      approveEdit: 'Consentire questa modifica al documento?',
      approveUrl: 'Consentire la lettura di questa pagina web?',
      approveTool: 'Consentire questo strumento esterno?',
      allow: 'Consenti',
      always: 'Consenti sempre in questa chat',
      deny: 'Nega',
      declined: 'Hai rifiutato la modifica. Nulla è stato modificato.',
      dropUnreadable:
        'Tra i file trascinati da Cartelle o Recenti, la chat legge solo i preferiti. Aggiungi {names} ai preferiti o trascina i file dal gestore file.',
    },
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
    chats: 'Rozmowy',
    newChat: 'Nowa rozmowa',
    featured: 'Polecane',
    seeAll: 'Pokaż wszystkie',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Streść PDF', prompt: 'Streść ten plik PDF. ' },
      { ext: 'xlsx', label: 'Uporządkuj tabelę', prompt: 'Uporządkuj i sformatuj ten arkusz. ' },
      { ext: 'docx', label: 'Popraw raport', prompt: 'Popraw styl tego raportu. ' },
      {
        ext: 'pptx',
        label: 'Z notatek do slajdów',
        prompt: 'Utwórz krótką prezentację z tych notatek. ',
      },
    ],
    switchConfirm: {
      title: 'Zatrzymać bieżącą odpowiedź?',
      body: 'Przejście do innej rozmowy zatrzyma tworzenie odpowiedzi.',
      confirm: 'Zatrzymaj i przejdź',
      cancel: 'Kontynuuj',
    },
    permission: {
      title: 'Uprawnienia',
      modes: {
        plan: { label: 'Plan', description: 'Tylko odczyt i planowanie bez zmian w plikach' },
        ask: { label: 'Pytaj', description: 'Pytaj przed edycją i działaniami zewnętrznymi' },
        'auto-edit': {
          label: 'Autoedycja',
          description: 'Edytuj automatycznie i pytaj przed otwarciem zewnętrznego adresu URL',
        },
        full: {
          label: 'Pełna automatyka',
          description: 'Edytuj i uruchamiaj narzędzia bez potwierdzenia',
        },
      },
      approveEdit: 'Zezwolić na zmianę dokumentu?',
      approveUrl: 'Zezwolić na odczyt tej strony?',
      approveTool: 'Zezwolić na to narzędzie zewnętrzne?',
      allow: 'Zezwól',
      always: 'Zawsze zezwalaj w tej rozmowie',
      deny: 'Odmów',
      declined: 'Zmiana została odrzucona. Nic nie zmieniono.',
      dropUnreadable:
        'Z plików przeciągniętych z folderów lub ostatnich plików rozmowa może odczytać tylko te z gwiazdką. Oznacz {names} gwiazdką lub przeciągnij je z menedżera plików.',
    },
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
    chats: 'Chaty',
    newChat: 'Nový chat',
    featured: 'Doporučené',
    seeAll: 'Zobrazit vše',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Shrnout PDF', prompt: 'Shrň tento soubor PDF. ' },
      { ext: 'xlsx', label: 'Upravit tabulku', prompt: 'Uspořádej a naformátuj tuto tabulku. ' },
      { ext: 'docx', label: 'Vylepšit zprávu', prompt: 'Vylepši styl této zprávy. ' },
      {
        ext: 'pptx',
        label: 'Z poznámek na snímky',
        prompt: 'Vytvoř z těchto poznámek krátkou prezentaci. ',
      },
    ],
    switchConfirm: {
      title: 'Zastavit aktuální odpověď?',
      body: 'Přechodem do jiného chatu zastavíte vytváření odpovědi.',
      confirm: 'Zastavit a přejít',
      cancel: 'Pokračovat',
    },
    permission: {
      title: 'Oprávnění',
      modes: {
        plan: { label: 'Plán', description: 'Pouze čtení a plánování bez úprav souborů' },
        ask: {
          label: 'Ptát se',
          description: 'Ptát se před úpravami dokumentů a externími akcemi',
        },
        'auto-edit': {
          label: 'Autoúpravy',
          description: 'Upravovat automaticky, ptát se před přístupem na externí adresy',
        },
        full: {
          label: 'Plná automatika',
          description: 'Upravovat a používat nástroje bez potvrzení',
        },
      },
      approveEdit: 'Povolit tuto změnu dokumentu?',
      approveUrl: 'Povolit čtení této stránky?',
      approveTool: 'Povolit tento externí nástroj?',
      allow: 'Povolit',
      always: 'V tomto chatu vždy povolit',
      deny: 'Zamítnout',
      declined: 'Změna byla zamítnuta. Nic se neupravilo.',
      dropUnreadable:
        'Z položek přetažených ze složek nebo nedávných souborů může chat číst jen soubory s hvězdičkou. Označte {names} hvězdičkou nebo je přetáhněte ze správce souborů.',
    },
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
    chats: 'Gesprekken',
    newChat: 'Nieuw gesprek',
    featured: 'Uitgelicht',
    seeAll: 'Alles bekijken',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Pdf samenvatten', prompt: 'Vat deze pdf samen. ' },
      { ext: 'xlsx', label: 'Tabel ordenen', prompt: 'Orden dit werkblad en maak het op. ' },
      { ext: 'docx', label: 'Verslag verbeteren', prompt: 'Verbeter de tekst van dit verslag. ' },
      {
        ext: 'pptx',
        label: 'Notities naar dia’s',
        prompt: 'Maak een korte presentatie van deze notities. ',
      },
    ],
    switchConfirm: {
      title: 'Huidig antwoord stoppen?',
      body: 'Als je van gesprek wisselt, stopt het huidige antwoord.',
      confirm: 'Stoppen en wisselen',
      cancel: 'Doorgaan',
    },
    permission: {
      title: 'Machtigingen',
      modes: {
        plan: {
          label: 'Plannen',
          description: 'Alleen lezen en plannen, zonder bestanden te wijzigen',
        },
        ask: { label: 'Vragen', description: 'Vraag het vóór wijzigingen en externe acties' },
        'auto-edit': {
          label: 'Auto-bewerken',
          description: 'Bewerk documenten automatisch en vraag het vóór toegang tot externe URL’s',
        },
        full: {
          label: 'Volautomatisch',
          description: 'Bewerk en gebruik hulpmiddelen zonder bevestiging',
        },
      },
      approveEdit: 'Deze wijziging in het document toestaan?',
      approveUrl: 'Het lezen van deze webpagina toestaan?',
      approveTool: 'Dit externe hulpmiddel toestaan?',
      allow: 'Toestaan',
      always: 'Altijd toestaan in dit gesprek',
      deny: 'Weigeren',
      declined: 'Je hebt geweigerd. Er is niets gewijzigd.',
      dropUnreadable:
        'Vanuit Mappen of Recent kan het gesprek alleen gesleepte bestanden met een ster lezen. Geef {names} een ster of sleep ze vanuit je bestandsbeheerder.',
    },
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
    chats: 'Sembang',
    newChat: 'Sembang baharu',
    featured: 'Pilihan',
    seeAll: 'Lihat semua',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Ringkaskan PDF', prompt: 'Ringkaskan PDF ini. ' },
      { ext: 'xlsx', label: 'Kemaskan jadual', prompt: 'Susun dan formatkan hamparan ini. ' },
      { ext: 'docx', label: 'Perkemas laporan', prompt: 'Perbaik gaya bahasa laporan ini. ' },
      {
        ext: 'pptx',
        label: 'Nota kepada slaid',
        prompt: 'Hasilkan pembentangan ringkas daripada nota ini. ',
      },
    ],
    switchConfirm: {
      title: 'Hentikan jawapan semasa?',
      body: 'Bertukar sembang akan menghentikan jawapan yang sedang dijana.',
      confirm: 'Henti dan tukar',
      cancel: 'Teruskan',
    },
    permission: {
      title: 'Kebenaran',
      modes: {
        plan: { label: 'Rancang', description: 'Baca dan rancang sahaja tanpa mengubah fail' },
        ask: {
          label: 'Tanya dahulu',
          description: 'Minta izin sebelum menyunting dokumen dan melakukan tindakan luaran',
        },
        'auto-edit': {
          label: 'Sunting automatik',
          description:
            'Sunting dokumen secara automatik dan minta izin sebelum membuka pautan luaran',
        },
        full: {
          label: 'Automatik penuh',
          description: 'Sunting dan jalankan alat tanpa meminta pengesahan',
        },
      },
      approveEdit: 'Benarkan perubahan pada dokumen ini?',
      approveUrl: 'Benarkan halaman web ini dibaca?',
      approveTool: 'Benarkan penggunaan alat luaran ini?',
      allow: 'Benarkan',
      always: 'Sentiasa benarkan dalam sembang ini',
      deny: 'Tolak',
      declined: 'Anda menolak. Tiada perubahan dibuat.',
      dropUnreadable:
        'Daripada folder atau fail terbaharu, sembang hanya boleh membaca fail berbintang. Tandakan {names} dengan bintang atau seret fail ke sini daripada pengurus fail.',
    },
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
    chats: 'שיחות',
    newChat: 'שיחה חדשה',
    featured: 'מומלצות',
    seeAll: 'הצג הכול',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'סיכום PDF', prompt: 'סכמו את קובץ ה־PDF הזה. ' },
      { ext: 'xlsx', label: 'סידור טבלה', prompt: 'סדרו ועצבו את הגיליון הזה. ' },
      { ext: 'docx', label: 'שיפור דוח', prompt: 'שפרו את הניסוח של הדוח הזה. ' },
      { ext: 'pptx', label: 'מהערות לשקופיות', prompt: 'צרו מצגת קצרה מההערות האלה. ' },
    ],
    switchConfirm: {
      title: 'לעצור את התשובה הנוכחית?',
      body: 'מעבר לשיחה אחרת יעצור את כתיבת התשובה הנוכחית.',
      confirm: 'עצירה ומעבר',
      cancel: 'המשך עבודה',
    },
    permission: {
      title: 'הרשאות',
      modes: {
        plan: { label: 'תכנון', description: 'קריאה ותכנון בלבד, ללא עריכת קבצים' },
        ask: { label: 'בקשת אישור', description: 'בקשת אישור לפני עריכת מסמכים ופעולות חיצוניות' },
        'auto-edit': {
          label: 'עריכה אוטומטית',
          description: 'עריכה אוטומטית ובקשת אישור לפני גישה לקישורים חיצוניים',
        },
        full: { label: 'אוטומטי מלא', description: 'עריכה והפעלת כלים ללא בקשת אישור' },
      },
      approveEdit: 'לאשר את השינוי במסמך?',
      approveUrl: 'לאפשר קריאה של דף האינטרנט הזה?',
      approveTool: 'לאפשר שימוש בכלי החיצוני הזה?',
      allow: 'אישור',
      always: 'אישור תמיד בשיחה הזו',
      deny: 'דחייה',
      declined: 'דחיתם את השינוי. המסמך לא נערך.',
      dropUnreadable:
        'מתיקיות ומרשימת הקבצים האחרונים אפשר לקרוא בצ׳אט רק קבצים שסומנו בכוכב. סמנו את {names} בכוכב או גררו לכאן את הקבצים ממנהל הקבצים.',
    },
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
    chats: 'चैट',
    newChat: 'नई चैट',
    featured: 'चुनिंदा',
    seeAll: 'सभी देखें',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'PDF का सारांश', prompt: 'इस PDF का सारांश बनाएँ। ' },
      {
        ext: 'xlsx',
        label: 'तालिका व्यवस्थित करें',
        prompt: 'इस स्प्रेडशीट का डेटा व्यवस्थित और फ़ॉर्मैट करें। ',
      },
      { ext: 'docx', label: 'रिपोर्ट सुधारें', prompt: 'इस रिपोर्ट की भाषा सुधारें। ' },
      {
        ext: 'pptx',
        label: 'नोट्स से स्लाइड बनाएँ',
        prompt: 'इन नोट्स से एक छोटी प्रस्तुति बनाएँ। ',
      },
    ],
    switchConfirm: {
      title: 'मौजूदा जवाब रोकें?',
      body: 'दूसरी चैट खोलने पर मौजूदा जवाब रुक जाएगा।',
      confirm: 'रोककर चैट बदलें',
      cancel: 'काम जारी रखें',
    },
    permission: {
      title: 'अनुमतियाँ',
      modes: {
        plan: { label: 'योजना', description: 'केवल पढ़ें और योजना बनाएँ। फ़ाइलें न बदलें।' },
        ask: {
          label: 'पूछें',
          description: 'दस्तावेज़ में बदलाव और बाहरी कार्रवाइयों से पहले पूछें',
        },
        'auto-edit': {
          label: 'अपने आप संपादन',
          description: 'दस्तावेज़ अपने आप बदलें और बाहरी लिंक खोलने से पहले पूछें',
        },
        full: { label: 'पूरी तरह स्वचालित', description: 'पुष्टि के बिना बदलाव करें और टूल चलाएँ' },
      },
      approveEdit: 'दस्तावेज़ में इस बदलाव की अनुमति दें?',
      approveUrl: 'इस वेब पेज को पढ़ने की अनुमति दें?',
      approveTool: 'इस बाहरी टूल के इस्तेमाल की अनुमति दें?',
      allow: 'अनुमति दें',
      always: 'इस चैट में हमेशा अनुमति दें',
      deny: 'मना करें',
      declined: 'आपने मना किया, इसलिए कोई बदलाव नहीं किया गया।',
      dropUnreadable:
        'चैट फ़ोल्डरों या हाल की फ़ाइलों में से केवल तारे वाली फ़ाइलें पढ़ सकती है। {names} पर तारा लगाएँ या फ़ाइल मैनेजर से उन्हें यहाँ खींचें।',
    },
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
    chats: '聊天',
    newChat: '新增聊天',
    featured: '精選',
    seeAll: '查看全部',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: '摘要 PDF', prompt: '請摘要這份 PDF。 ' },
      { ext: 'xlsx', label: '整理表格', prompt: '請整理這份試算表並設定格式。 ' },
      { ext: 'docx', label: '潤飾報告', prompt: '請潤飾這份報告的文字。 ' },
      { ext: 'pptx', label: '筆記轉簡報', prompt: '請將這些筆記整理成簡短的簡報。 ' },
    ],
    switchConfirm: {
      title: '要停止目前的回覆嗎？',
      body: '切換聊天會停止正在產生的回覆。',
      confirm: '停止並切換',
      cancel: '繼續產生',
    },
    permission: {
      title: '權限',
      modes: {
        plan: { label: '規劃', description: '僅讀取和規劃，不編輯檔案' },
        ask: { label: '先詢問', description: '編輯文件和執行外部動作前詢問' },
        'auto-edit': { label: '自動編輯', description: '自動編輯文件，存取外部網址前詢問' },
        full: { label: '全自動', description: '編輯和執行工具時無需確認' },
      },
      approveEdit: '允許變更這份文件嗎？',
      approveUrl: '允許讀取這個網頁嗎？',
      approveTool: '允許使用這個外部工具嗎？',
      allow: '允許',
      always: '一律允許此聊天',
      deny: '拒絕',
      declined: '你已拒絕變更，檔案未修改。',
      dropUnreadable:
        '從資料夾或最近使用拖入的檔案須先加上星號。請為 {names} 加上星號，或從檔案管理員拖入。',
    },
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
    chats: 'Trò chuyện',
    newChat: 'Cuộc trò chuyện mới',
    featured: 'Nổi bật',
    seeAll: 'Xem tất cả',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'Tóm tắt PDF', prompt: 'Tóm tắt tệp PDF này. ' },
      { ext: 'xlsx', label: 'Sắp xếp bảng', prompt: 'Sắp xếp và định dạng bảng tính này. ' },
      {
        ext: 'docx',
        label: 'Chỉnh sửa báo cáo',
        prompt: 'Cải thiện cách diễn đạt trong báo cáo này. ',
      },
      {
        ext: 'pptx',
        label: 'Tạo trang chiếu từ ghi chú',
        prompt: 'Tạo bài thuyết trình ngắn từ các ghi chú này. ',
      },
    ],
    switchConfirm: {
      title: 'Dừng câu trả lời hiện tại?',
      body: 'Chuyển cuộc trò chuyện sẽ dừng câu trả lời đang được tạo.',
      confirm: 'Dừng và chuyển',
      cancel: 'Tiếp tục',
    },
    permission: {
      title: 'Quyền',
      modes: {
        plan: {
          label: 'Lập kế hoạch',
          description: 'Chỉ đọc và lập kế hoạch, không chỉnh sửa tệp',
        },
        ask: {
          label: 'Hỏi trước',
          description: 'Hỏi trước khi sửa tài liệu hoặc thực hiện thao tác bên ngoài',
        },
        'auto-edit': {
          label: 'Tự động sửa',
          description: 'Tự động sửa tài liệu và hỏi trước khi mở liên kết bên ngoài',
        },
        full: {
          label: 'Tự động hoàn toàn',
          description: 'Chỉnh sửa và chạy công cụ mà không hỏi lại',
        },
      },
      approveEdit: 'Cho phép thay đổi tài liệu này?',
      approveUrl: 'Cho phép đọc trang web này?',
      approveTool: 'Cho phép sử dụng công cụ bên ngoài này?',
      allow: 'Cho phép',
      always: 'Luôn cho phép trong cuộc trò chuyện này',
      deny: 'Từ chối',
      declined: 'Bạn đã từ chối nên không có gì thay đổi.',
      dropUnreadable:
        'Trong thư mục hoặc danh sách tệp gần đây, cuộc trò chuyện chỉ đọc được các tệp gắn dấu sao. Hãy gắn dấu sao cho {names} hoặc kéo tệp từ trình quản lý tệp vào đây.',
    },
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
    chats: 'Sohbetler',
    newChat: 'Yeni sohbet',
    featured: 'Öne çıkanlar',
    seeAll: 'Tümünü gör',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'PDF özetle', prompt: "Bu PDF'yi özetle. " },
      {
        ext: 'xlsx',
        label: 'Tabloyu düzenle',
        prompt: 'Bu elektronik tabloyu düzenle ve biçimlendir. ',
      },
      { ext: 'docx', label: 'Raporu iyileştir', prompt: 'Bu raporun anlatımını iyileştir. ' },
      {
        ext: 'pptx',
        label: 'Notlardan slayt oluştur',
        prompt: 'Bu notlardan kısa bir sunu oluştur. ',
      },
    ],
    switchConfirm: {
      title: 'Geçerli yanıt durdurulsun mu?',
      body: 'Sohbet değiştirirseniz oluşturulmakta olan yanıt durur.',
      confirm: 'Durdur ve geç',
      cancel: 'Devam et',
    },
    permission: {
      title: 'İzinler',
      modes: {
        plan: { label: 'Planla', description: 'Yalnızca oku ve planla, dosyaları değiştirme' },
        ask: {
          label: 'Önce sor',
          description: 'Belge düzenlemelerinden ve dış işlemlerden önce sor',
        },
        'auto-edit': {
          label: 'Otomatik düzenle',
          description: 'Belgeleri otomatik düzenle, dış bağlantıları açmadan önce sor',
        },
        full: { label: 'Tam otomatik', description: 'Onay istemeden düzenle ve araçları çalıştır' },
      },
      approveEdit: 'Belgedeki bu değişikliğe izin verilsin mi?',
      approveUrl: 'Bu web sayfasının okunmasına izin verilsin mi?',
      approveTool: 'Bu harici araca izin verilsin mi?',
      allow: 'İzin ver',
      always: 'Bu sohbette her zaman izin ver',
      deny: 'Reddet',
      declined: 'Reddettiniz. Değişiklik yapılmadı.',
      dropUnreadable:
        'Sohbet, klasörlerden ve son dosyalardan yalnızca yıldızlı dosyaları okuyabilir. {names} için yıldız ekleyin veya dosyaları dosya yöneticisinden buraya sürükleyin.',
    },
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
    chats: 'Csevegések',
    newChat: 'Új csevegés',
    featured: 'Kiemelt',
    seeAll: 'Az összes',
    featuredAll: 'All',
    featuredDocs: 'Documents',
    featuredSheets: 'Spreadsheets',
    featuredSlides: 'Presentations',
    featuredTabs: 'Template categories',
    suggestions: [
      { ext: 'pdf', label: 'PDF összegzése', prompt: 'Foglald össze ezt a PDF-fájlt. ' },
      { ext: 'xlsx', label: 'Táblázat rendezése', prompt: 'Rendezd és formázd ezt a táblázatot. ' },
      { ext: 'docx', label: 'Jelentés javítása', prompt: 'Javítsd a jelentés megfogalmazását. ' },
      {
        ext: 'pptx',
        label: 'Jegyzetekből diák',
        prompt: 'Készíts rövid bemutatót ezekből a jegyzetekből. ',
      },
    ],
    switchConfirm: {
      title: 'Leállítja a jelenlegi választ?',
      body: 'Másik csevegésre váltáskor a válasz készítése leáll.',
      confirm: 'Leállítás és váltás',
      cancel: 'Folytatás',
    },
    permission: {
      title: 'Engedélyek',
      modes: {
        plan: {
          label: 'Tervezés',
          description: 'Csak olvasás és tervezés, a fájlok módosítása nélkül',
        },
        ask: {
          label: 'Megerősítés',
          description: 'Jóváhagyás kérése szerkesztés és külső műveletek előtt',
        },
        'auto-edit': {
          label: 'Önműködő szerkesztés',
          description: 'Automatikus szerkesztés, megerősítés külső hivatkozások megnyitása előtt',
        },
        full: {
          label: 'Teljesen automatikus',
          description: 'Szerkesztés és eszközök futtatása megerősítés nélkül',
        },
      },
      approveEdit: 'Engedélyezi a dokumentum módosítását?',
      approveUrl: 'Engedélyezi a weboldal olvasását?',
      approveTool: 'Engedélyezi a külső eszköz használatát?',
      allow: 'Engedélyezés',
      always: 'Mindig engedélyezve ebben a csevegésben',
      deny: 'Elutasítás',
      declined: 'Elutasította a módosítást, így a dokumentum változatlan maradt.',
      dropUnreadable:
        'A mappákból és a legutóbbi fájlok közül csak a csillaggal jelölt fájlokat olvashatja a csevegés. Jelölje meg csillaggal ezeket a fájlokat ({names}), vagy húzza ide őket a fájlkezelőből.',
    },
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
