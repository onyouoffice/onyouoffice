import type { Lang } from '@genoffice/i18n'

export const HOME_HEADLINES = [
  {
    en: 'Start with an idea.',
    ko: '아이디어 하나로 시작해 보세요.',
    zh: '从一个想法开始。',
    'zh-TW': '從一個想法開始。',
    ja: 'アイデアから始めましょう。',
    de: 'Alles beginnt mit einer Idee.',
    fr: 'Tout commence par une idée.',
    es: 'Empieza con una idea.',
    it: 'Inizia da un’idea.',
    pt: 'Comece com uma ideia.',
    nl: 'Begin met een idee.',
    ru: 'Начните с идеи.',
    pl: 'Zacznij od pomysłu.',
    cs: 'Začněte nápadem.',
    ar: 'ابدأ بفكرة.',
    he: 'מתחילים ברעיון.',
    hi: 'एक विचार से शुरू करें।',
    th: 'เริ่มจากไอเดียสักอย่าง',
    id: 'Mulai dari sebuah ide.',
    ms: 'Mulakan dengan satu idea.',
    vi: 'Bắt đầu từ một ý tưởng.',
    tr: 'Bir fikirle başlayın.',
    hu: 'Kezdje egy ötlettel.',
  },
  {
    en: 'What will you create today?',
    ko: '오늘은 무엇을 만들까요?',
    zh: '今天想创作什么？',
    'zh-TW': '今天想創作什麼？',
    ja: '今日は何を作りますか？',
    de: 'Was möchtest du heute erstellen?',
    fr: 'Que souhaitez-vous créer aujourd’hui ?',
    es: '¿Qué quieres crear hoy?',
    it: 'Cosa vuoi creare oggi?',
    pt: 'O que você quer criar hoje?',
    nl: 'Wat wil je vandaag maken?',
    ru: 'Что создадим сегодня?',
    pl: 'Co dziś stworzysz?',
    cs: 'Co dnes vytvoříte?',
    ar: 'ماذا ستنشئ اليوم؟',
    he: 'מה תרצו ליצור היום?',
    hi: 'आज क्या बनाना चाहेंगे?',
    th: 'วันนี้อยากสร้างอะไร',
    id: 'Apa yang ingin Anda buat hari ini?',
    ms: 'Apa yang ingin anda hasilkan hari ini?',
    vi: 'Hôm nay bạn muốn tạo gì?',
    tr: 'Bugün ne oluşturacaksınız?',
    hu: 'Mit hoz létre ma?',
  },
  {
    en: 'From thought to draft.',
    ko: '생각에서 초안까지.',
    zh: '让想法变成初稿。',
    'zh-TW': '讓想法成為初稿。',
    ja: '思いつきを下書きに。',
    de: 'Von der Idee zum Entwurf.',
    fr: 'De l’idée au brouillon.',
    es: 'De la idea al borrador.',
    it: 'Dall’idea alla bozza.',
    pt: 'Da ideia ao rascunho.',
    nl: 'Van idee naar concept.',
    ru: 'От идеи к черновику.',
    pl: 'Od pomysłu do szkicu.',
    cs: 'Od nápadu k návrhu.',
    ar: 'من الفكرة إلى المسودة.',
    he: 'מרעיון לטיוטה.',
    hi: 'विचार से मसौदे तक।',
    th: 'จากไอเดียสู่ฉบับร่าง',
    id: 'Dari ide menjadi draf.',
    ms: 'Daripada idea kepada draf.',
    vi: 'Từ ý tưởng đến bản nháp.',
    tr: 'Fikirden taslağa.',
    hu: 'Az ötlettől a vázlatig.',
  },
  {
    en: 'Make it happen.',
    ko: '생각을 현실로 만들어 보세요.',
    zh: '把想法变成现实。',
    'zh-TW': '把想法化為現實。',
    ja: 'アイデアを形にしましょう。',
    de: 'Setze deine Idee um.',
    fr: 'Donnez vie à votre idée.',
    es: 'Haz realidad tu idea.',
    it: 'Dai forma alla tua idea.',
    pt: 'Dê vida à sua ideia.',
    nl: 'Werk je idee uit.',
    ru: 'Воплотите свою идею.',
    pl: 'Zrealizuj swój pomysł.',
    cs: 'Uskutečněte svůj nápad.',
    ar: 'حوّل فكرتك إلى واقع.',
    he: 'הפכו רעיון למציאות.',
    hi: 'अपने विचार को साकार करें।',
    th: 'ทำไอเดียให้เป็นจริง',
    id: 'Wujudkan ide Anda.',
    ms: 'Realisasikan idea anda.',
    vi: 'Biến ý tưởng thành hiện thực.',
    tr: 'Fikrinizi hayata geçirin.',
    hu: 'Valósítsa meg ötletét.',
  },
] as const satisfies readonly Record<Lang, string>[]

// Show the first line once, then exhaust each shuffle before starting another.
export function nextHeadline(previous: unknown, random = Math.random): number[] {
  const indices = HOME_HEADLINES.map((_, i) => i)
  if (
    !Array.isArray(previous) ||
    !previous.length ||
    !previous.every((i) => indices.includes(i)) ||
    new Set(previous).size !== previous.length
  ) {
    return [0]
  }
  if (previous.length > 1) return previous.slice(1)
  const pool = indices.filter((i) => i !== previous[0])
  const order = pool.splice(Math.floor(random() * pool.length), 1)
  pool.push(previous[0])
  while (pool.length) order.push(...pool.splice(Math.floor(random() * pool.length), 1))
  return order
}
