import type { Lang } from '@genoffice/i18n'

/** Home's Templates gallery (see TemplatesGallery). */
export interface TemplatesStrings {
  /** sidebar entry, quick-start button and gallery heading */
  nav: string
  intro: string
  /** the card's second action: open it with the AI panel ready */
  useWithAi: string
  /** tooltip and accessible name of the card itself: `{title}` is the template */
  newFrom: string
  empty: string
}

export const TEMPLATES_STRINGS: Record<Lang, TemplatesStrings> = {
  zh: {
    nav: '模板',
    intro: '从现成的版式开始新文档。',
    useWithAi: '用 AI 填写',
    newFrom: '用「{title}」新建',
    empty: '暂无可用模板。',
  },
  en: {
    nav: 'Templates',
    intro: 'Start a new document from a ready-made layout.',
    useWithAi: 'Use with AI',
    newFrom: 'New from {title}',
    empty: 'No templates are available.',
  },
  ja: {
    nav: 'テンプレート',
    intro: '用意されたレイアウトから新しい文書を始めます。',
    useWithAi: 'AI と使う',
    newFrom: '「{title}」から新規作成',
    empty: '使えるテンプレートがありません。',
  },
  ko: {
    nav: '템플릿',
    intro: '준비된 레이아웃으로 새 문서를 시작하세요.',
    useWithAi: 'AI와 함께 쓰기',
    newFrom: '‘{title}’으로 새로 만들기',
    empty: '사용할 수 있는 템플릿이 없습니다.',
  },
  fr: {
    nav: 'Modèles',
    intro: 'Commencez un nouveau document à partir d’une mise en page prête.',
    useWithAi: 'Utiliser avec l’IA',
    newFrom: 'Nouveau à partir de {title}',
    empty: 'Aucun modèle disponible.',
  },
  de: {
    nav: 'Vorlagen',
    intro: 'Beginnen Sie ein neues Dokument mit einem fertigen Layout.',
    useWithAi: 'Mit KI verwenden',
    newFrom: 'Neu aus {title}',
    empty: 'Keine Vorlagen verfügbar.',
  },
  es: {
    nav: 'Plantillas',
    intro: 'Empieza un documento nuevo con un diseño ya preparado.',
    useWithAi: 'Usar con IA',
    newFrom: 'Nuevo desde {title}',
    empty: 'No hay plantillas disponibles.',
  },
  th: {
    nav: 'เทมเพลต',
    intro: 'เริ่มเอกสารใหม่จากเลย์เอาต์สำเร็จรูป',
    useWithAi: 'ใช้กับ AI',
    newFrom: 'สร้างใหม่จาก {title}',
    empty: 'ไม่มีเทมเพลตให้ใช้',
  },
  id: {
    nav: 'Templat',
    intro: 'Mulai dokumen baru dari tata letak yang sudah jadi.',
    useWithAi: 'Gunakan dengan AI',
    newFrom: 'Baru dari {title}',
    empty: 'Tidak ada templat yang tersedia.',
  },
  ru: {
    nav: 'Шаблоны',
    intro: 'Начните новый документ с готового макета.',
    useWithAi: 'С помощью ИИ',
    newFrom: 'Создать из «{title}»',
    empty: 'Нет доступных шаблонов.',
  },
  ar: {
    nav: 'القوالب',
    intro: 'ابدأ مستندًا جديدًا من تخطيط جاهز.',
    useWithAi: 'استخدم مع الذكاء الاصطناعي',
    newFrom: 'جديد من {title}',
    empty: 'لا توجد قوالب متاحة.',
  },
  pt: {
    nav: 'Modelos',
    intro: 'Comece um novo documento com um layout pronto.',
    useWithAi: 'Usar com IA',
    newFrom: 'Novo a partir de {title}',
    empty: 'Nenhum modelo disponível.',
  },
  it: {
    nav: 'Modelli',
    intro: 'Inizia un nuovo documento da un layout già pronto.',
    useWithAi: 'Usa con l’IA',
    newFrom: 'Nuovo da {title}',
    empty: 'Nessun modello disponibile.',
  },
  pl: {
    nav: 'Szablony',
    intro: 'Zacznij nowy dokument od gotowego układu.',
    useWithAi: 'Użyj z AI',
    newFrom: 'Nowy z: {title}',
    empty: 'Brak dostępnych szablonów.',
  },
  cs: {
    nav: 'Šablony',
    intro: 'Začněte nový dokument z hotového rozvržení.',
    useWithAi: 'Použít s AI',
    newFrom: 'Nový ze šablony {title}',
    empty: 'Nejsou k dispozici žádné šablony.',
  },
  nl: {
    nav: 'Sjablonen',
    intro: 'Begin een nieuw document met een kant-en-klare indeling.',
    useWithAi: 'Gebruiken met AI',
    newFrom: 'Nieuw vanuit {title}',
    empty: 'Geen sjablonen beschikbaar.',
  },
  ms: {
    nav: 'Templat',
    intro: 'Mulakan dokumen baharu daripada susun atur sedia ada.',
    useWithAi: 'Guna dengan AI',
    newFrom: 'Baharu daripada {title}',
    empty: 'Tiada templat tersedia.',
  },
  he: {
    nav: 'תבניות',
    intro: 'התחילו מסמך חדש מפריסה מוכנה.',
    useWithAi: 'שימוש עם AI',
    newFrom: 'חדש מתוך {title}',
    empty: 'אין תבניות זמינות.',
  },
  hi: {
    nav: 'टेम्पलेट',
    intro: 'तैयार लेआउट से नया दस्तावेज़ शुरू करें।',
    useWithAi: 'AI के साथ उपयोग करें',
    newFrom: '{title} से नया',
    empty: 'कोई टेम्पलेट उपलब्ध नहीं है।',
  },
  vi: {
    nav: 'Mẫu',
    intro: 'Bắt đầu tài liệu mới từ một bố cục có sẵn.',
    useWithAi: 'Dùng với AI',
    newFrom: 'Tạo mới từ {title}',
    empty: 'Không có mẫu nào.',
  },
  tr: {
    nav: 'Şablonlar',
    intro: 'Hazır bir düzenle yeni bir belge başlatın.',
    useWithAi: 'AI ile kullan',
    newFrom: '{title} ile yeni',
    empty: 'Kullanılabilir şablon yok.',
  },
  hu: {
    nav: 'Sablonok',
    intro: 'Kezdjen új dokumentumot egy kész elrendezésből.',
    useWithAi: 'Használat AI-jal',
    newFrom: 'Új ebből: {title}',
    empty: 'Nincs elérhető sablon.',
  },
  'zh-TW': {
    nav: '範本',
    intro: '從現成的版面開始新文件。',
    useWithAi: '用 AI 填寫',
    newFrom: '用「{title}」新增',
    empty: '目前沒有可用的範本。',
  },
}
