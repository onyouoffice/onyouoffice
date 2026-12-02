import type { Lang } from '@genoffice/i18n'

/** Home banner shown while no AI model is usable (see AiSetupBanner). */
export interface AiSetupStrings {
  /** a signed-in ChatGPT plan was found on this computer */
  planFound: string
  usePlan: string
  notNow: string
  /** nothing usable and no plan found */
  none: string
  setUp: string
  /** a signed-in Claude plan was found (through the user's own claude CLI) */
  claudeFound: string
  useClaude: string
  /** both plans were found: the banner shows one button per plan */
  bothFound: string
  /** Settings › AI Model: note and path label for the Claude plan */
  claudeHint: string
  claudePath: string
  /** Settings › AI Model › Provider: names of the two plan providers */
  chatgptPlan: string
  claudePlan: string
  /** Provider list group headers */
  groupPlan: string
  groupFree: string
  groupKey: string
  /** Provider list: Ollama / LM Studio on this computer (saved as a custom endpoint) */
  localProvider: string
  /** Provider list: OpenRouter, which also serves free models */
  openrouterFree: string
  /** OpenRouter's router model (openrouter/auto) */
  modelAuto: string
}

export const AI_SETUP_STRINGS: Record<Lang, AiSetupStrings> = {
  zh: {
    planFound: '在这台电脑上找到了已登录的 ChatGPT 方案。要用它来驱动 AI 吗？',
    usePlan: '使用我的 ChatGPT 方案',
    notNow: '暂不',
    none: '连接一个 AI 即可开始用 AI 写作：ChatGPT/Claude 方案或 API 密钥。',
    setUp: '连接 AI',
    claudeFound: '在这台电脑上找到了已登录的 Claude 方案。要用它来驱动 AI 吗？',
    useClaude: '使用我的 Claude 方案',
    bothFound: '在这台电脑上找到了已登录的 ChatGPT 和 Claude 方案。要用哪一个来驱动 AI？',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude 可执行文件',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  en: {
    planFound: 'Your ChatGPT plan is signed in on this computer. Use it for chats?',
    usePlan: 'Use my ChatGPT plan',
    notNow: 'Not now',
    none: 'Use free models or your ChatGPT or Claude plan. Or set it up later in Settings.',
    setUp: 'Connect',
    claudeFound: 'Your Claude plan is signed in on this computer. Use it for chats?',
    useClaude: 'Use my Claude plan',
    bothFound:
      'Your ChatGPT and Claude plans are both signed in on this computer. Which one should chats use?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude executable',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  ja: {
    planFound: 'このパソコンでログイン済みの ChatGPT プランが見つかりました。AI に使いますか？',
    usePlan: '自分の ChatGPT プランを使う',
    notNow: '今はしない',
    none: 'AI を接続すると AI で書けます。ChatGPT/Claude プランか API キーを使えます。',
    setUp: 'AI を接続',
    claudeFound: 'このパソコンでログイン済みの Claude プランが見つかりました。AI に使いますか？',
    useClaude: '自分の Claude プランを使う',
    bothFound:
      'このパソコンでログイン済みの ChatGPT プランと Claude プランが見つかりました。AI にどちらを使いますか？',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude 実行ファイル',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  ko: {
    planFound: '이 컴퓨터에 ChatGPT 요금제가 로그인돼 있어요. 채팅에 쓸까요?',
    usePlan: '내 ChatGPT 요금제 쓰기',
    notNow: '나중에',
    none: '무료 모델이나 내 ChatGPT·Claude 요금제를 쓰세요. 설정에서 나중에 해도 돼요.',
    setUp: '연결하기',
    claudeFound: '이 컴퓨터에 Claude 요금제가 로그인돼 있어요. 채팅에 쓸까요?',
    useClaude: '내 Claude 요금제 쓰기',
    bothFound:
      '이 컴퓨터에 ChatGPT와 Claude 요금제가 모두 로그인돼 있어요. 채팅에 어느 쪽을 쓸까요?',
    claudeHint:
      '이 컴퓨터에 설치된 Claude Code를 사용해요. 로그인은 Claude Code에서 하고, 사용량은 내 Claude 요금제에 포함돼요.',
    claudePath: 'claude 실행 파일',
    chatgptPlan: 'ChatGPT 요금제',
    claudePlan: 'Claude 요금제',
    groupPlan: '내 요금제',
    groupFree: '무료',
    groupKey: 'API 키',
    localProvider: '이 컴퓨터 (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (무료 모델)',
    modelAuto: '자동 (가장 알맞은 모델)',
  },
  fr: {
    planFound:
      'Un forfait ChatGPT connecté a été trouvé sur cet ordinateur. L’utiliser pour l’IA ?',
    usePlan: 'Utiliser mon forfait ChatGPT',
    notNow: 'Plus tard',
    none: 'Connectez une IA pour écrire avec elle : votre forfait ChatGPT/Claude ou une clé API.',
    setUp: 'Connecter une IA',
    claudeFound:
      'Un forfait Claude connecté a été trouvé sur cet ordinateur. L’utiliser pour l’IA ?',
    useClaude: 'Utiliser mon forfait Claude',
    bothFound:
      'Des forfaits ChatGPT et Claude connectés ont été trouvés sur cet ordinateur. Lequel utiliser pour l’IA ?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Exécutable claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  de: {
    planFound:
      'Auf diesem Computer wurde ein angemeldeter ChatGPT-Tarif gefunden. Für die KI verwenden?',
    usePlan: 'Meinen ChatGPT-Tarif verwenden',
    notNow: 'Später',
    none: 'Verbinde eine KI, um mit ihr zu schreiben: deinen ChatGPT/Claude-Tarif oder einen API-Schlüssel.',
    setUp: 'KI verbinden',
    claudeFound:
      'Auf diesem Computer wurde ein angemeldeter Claude-Tarif gefunden. Für die KI verwenden?',
    useClaude: 'Meinen Claude-Tarif verwenden',
    bothFound:
      'Auf diesem Computer wurden angemeldete ChatGPT- und Claude-Tarife gefunden. Welchen soll die KI verwenden?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude-Programmdatei',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  es: {
    planFound:
      'Se encontró un plan de ChatGPT con sesión iniciada en este equipo. ¿Usarlo para la IA?',
    usePlan: 'Usar mi plan de ChatGPT',
    notNow: 'Ahora no',
    none: 'Conecta una IA para escribir con ella: tu plan de ChatGPT/Claude o una clave de API.',
    setUp: 'Conectar una IA',
    claudeFound:
      'Se encontró un plan de Claude con sesión iniciada en este equipo. ¿Usarlo para la IA?',
    useClaude: 'Usar mi plan de Claude',
    bothFound:
      'Se encontraron planes de ChatGPT y de Claude con sesión iniciada en este equipo. ¿Cuál usar para la IA?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Ejecutable de claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  th: {
    planFound: 'พบแพ็กเกจ ChatGPT ที่ลงชื่อเข้าใช้แล้วในคอมพิวเตอร์นี้ ใช้กับ AI ไหม',
    usePlan: 'ใช้แพ็กเกจ ChatGPT ของฉัน',
    notNow: 'ไว้ทีหลัง',
    none: 'เชื่อมต่อ AI เพื่อเขียนร่วมกัน: แพ็กเกจ ChatGPT/Claude หรือคีย์ API',
    setUp: 'เชื่อมต่อ AI',
    claudeFound: 'พบแพ็กเกจ Claude ที่ลงชื่อเข้าใช้แล้วในคอมพิวเตอร์นี้ ใช้กับ AI ไหม',
    useClaude: 'ใช้แพ็กเกจ Claude ของฉัน',
    bothFound:
      'พบแพ็กเกจ ChatGPT และ Claude ที่ลงชื่อเข้าใช้แล้วในคอมพิวเตอร์นี้ จะใช้อันไหนกับ AI',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'ไฟล์ปฏิบัติการ claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  id: {
    planFound: 'Paket ChatGPT yang sudah masuk ditemukan di komputer ini. Gunakan untuk AI?',
    usePlan: 'Gunakan paket ChatGPT saya',
    notNow: 'Nanti',
    none: 'Hubungkan AI untuk menulis bersamanya: paket ChatGPT/Claude atau kunci API.',
    setUp: 'Hubungkan AI',
    claudeFound: 'Paket Claude yang sudah masuk ditemukan di komputer ini. Gunakan untuk AI?',
    useClaude: 'Gunakan paket Claude saya',
    bothFound:
      'Paket ChatGPT dan Claude yang sudah masuk ditemukan di komputer ini. Mana yang dipakai untuk AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Berkas eksekusi claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  ru: {
    planFound: 'На этом компьютере найден активный тариф ChatGPT. Использовать его для ИИ?',
    usePlan: 'Использовать мой тариф ChatGPT',
    notNow: 'Не сейчас',
    none: 'Подключите ИИ, чтобы писать вместе с ним: тариф ChatGPT/Claude или ключ API.',
    setUp: 'Подключить ИИ',
    claudeFound: 'На этом компьютере найден активный тариф Claude. Использовать его для ИИ?',
    useClaude: 'Использовать мой тариф Claude',
    bothFound:
      'На этом компьютере найдены активные тарифы ChatGPT и Claude. Какой использовать для ИИ?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Исполняемый файл claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  ar: {
    planFound:
      'تم العثور على اشتراك ChatGPT مسجَّل الدخول على هذا الحاسوب. هل تستخدمه للذكاء الاصطناعي؟',
    usePlan: 'استخدام اشتراكي في ChatGPT',
    notNow: 'ليس الآن',
    none: 'اربط ذكاءً اصطناعيًا لتكتب معه: اشتراك ChatGPT/Claude أو مفتاح API.',
    setUp: 'ربط ذكاء اصطناعي',
    claudeFound:
      'تم العثور على اشتراك Claude مسجَّل الدخول على هذا الحاسوب. هل تستخدمه للذكاء الاصطناعي؟',
    useClaude: 'استخدام اشتراكي في Claude',
    bothFound:
      'تم العثور على اشتراكَي ChatGPT وClaude مسجَّلَي الدخول على هذا الحاسوب. أيهما تستخدم للذكاء الاصطناعي؟',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'ملف claude التنفيذي',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  pt: {
    planFound:
      'Foi encontrado um plano do ChatGPT com sessão iniciada neste computador. Usar para a IA?',
    usePlan: 'Usar meu plano do ChatGPT',
    notNow: 'Agora não',
    none: 'Conecte uma IA para escrever com ela: seu plano do ChatGPT/Claude ou uma chave de API.',
    setUp: 'Conectar uma IA',
    claudeFound:
      'Foi encontrado um plano do Claude com sessão iniciada neste computador. Usar para a IA?',
    useClaude: 'Usar meu plano do Claude',
    bothFound:
      'Foram encontrados planos do ChatGPT e do Claude com sessão iniciada neste computador. Qual usar para a IA?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Executável do claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  it: {
    planFound:
      'Trovato su questo computer un piano ChatGPT con accesso effettuato. Usarlo per l’IA?',
    usePlan: 'Usa il mio piano ChatGPT',
    notNow: 'Non ora',
    none: 'Collega un’IA per scrivere con lei: il tuo piano ChatGPT/Claude o una chiave API.',
    setUp: 'Collega un’IA',
    claudeFound:
      'Trovato su questo computer un piano Claude con accesso effettuato. Usarlo per l’IA?',
    useClaude: 'Usa il mio piano Claude',
    bothFound:
      'Trovati su questo computer piani ChatGPT e Claude con accesso effettuato. Quale usare per l’IA?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Eseguibile claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  pl: {
    planFound: 'Na tym komputerze znaleziono zalogowany plan ChatGPT. Użyć go do AI?',
    usePlan: 'Użyj mojego planu ChatGPT',
    notNow: 'Nie teraz',
    none: 'Połącz AI, aby z nią pisać: swój plan ChatGPT/Claude albo klucz API.',
    setUp: 'Połącz AI',
    claudeFound: 'Na tym komputerze znaleziono zalogowany plan Claude. Użyć go do AI?',
    useClaude: 'Użyj mojego planu Claude',
    bothFound:
      'Na tym komputerze znaleziono zalogowane plany ChatGPT i Claude. Którego użyć do AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Plik wykonywalny claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  cs: {
    planFound: 'Na tomto počítači byl nalezen přihlášený tarif ChatGPT. Použít ho pro AI?',
    usePlan: 'Použít můj tarif ChatGPT',
    notNow: 'Teď ne',
    none: 'Připojte AI a pište s ní: svůj tarif ChatGPT/Claude nebo klíč API.',
    setUp: 'Připojit AI',
    claudeFound: 'Na tomto počítači byl nalezen přihlášený tarif Claude. Použít ho pro AI?',
    useClaude: 'Použít můj tarif Claude',
    bothFound:
      'Na tomto počítači byly nalezeny přihlášené tarify ChatGPT a Claude. Který použít pro AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Spustitelný soubor claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  nl: {
    planFound:
      'Er is een ingelogd ChatGPT-abonnement op deze computer gevonden. Gebruiken voor AI?',
    usePlan: 'Mijn ChatGPT-abonnement gebruiken',
    notNow: 'Niet nu',
    none: 'Verbind een AI om ermee te schrijven: je ChatGPT/Claude-abonnement of een API-sleutel.',
    setUp: 'AI verbinden',
    claudeFound:
      'Er is een ingelogd Claude-abonnement op deze computer gevonden. Gebruiken voor AI?',
    useClaude: 'Mijn Claude-abonnement gebruiken',
    bothFound:
      'Er zijn ingelogde ChatGPT- en Claude-abonnementen op deze computer gevonden. Welke gebruiken voor AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude-programmabestand',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  ms: {
    planFound: 'Pelan ChatGPT yang telah log masuk ditemui pada komputer ini. Gunakan untuk AI?',
    usePlan: 'Guna pelan ChatGPT saya',
    notNow: 'Bukan sekarang',
    none: 'Sambungkan AI untuk menulis bersamanya: pelan ChatGPT/Claude atau kunci API.',
    setUp: 'Sambungkan AI',
    claudeFound: 'Pelan Claude yang telah log masuk ditemui pada komputer ini. Gunakan untuk AI?',
    useClaude: 'Guna pelan Claude saya',
    bothFound:
      'Pelan ChatGPT dan Claude yang telah log masuk ditemui pada komputer ini. Yang mana untuk AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Fail boleh laku claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  he: {
    planFound: 'נמצאה במחשב הזה תוכנית ChatGPT מחוברת. להשתמש בה עבור AI?',
    usePlan: 'להשתמש בתוכנית ChatGPT שלי',
    notNow: 'לא עכשיו',
    none: 'חברו AI כדי לכתוב איתו: תוכנית ChatGPT/Claude או מפתח API.',
    setUp: 'חיבור AI',
    claudeFound: 'נמצאה במחשב הזה תוכנית Claude מחוברת. להשתמש בה עבור AI?',
    useClaude: 'להשתמש בתוכנית Claude שלי',
    bothFound: 'נמצאו במחשב הזה תוכניות ChatGPT ו-Claude מחוברות. באיזו להשתמש עבור AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'קובץ ההפעלה של claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  hi: {
    planFound:
      'इस कंप्यूटर पर साइन-इन किया हुआ ChatGPT प्लान मिला। क्या इसे AI के लिए इस्तेमाल करें?',
    usePlan: 'मेरा ChatGPT प्लान इस्तेमाल करें',
    notNow: 'अभी नहीं',
    none: 'AI के साथ लिखने के लिए कोई AI जोड़ें: अपना ChatGPT/Claude प्लान या API कुंजी।',
    setUp: 'AI जोड़ें',
    claudeFound:
      'इस कंप्यूटर पर साइन-इन किया हुआ Claude प्लान मिला। क्या इसे AI के लिए इस्तेमाल करें?',
    useClaude: 'मेरा Claude प्लान इस्तेमाल करें',
    bothFound:
      'इस कंप्यूटर पर साइन-इन किए हुए ChatGPT और Claude प्लान मिले। AI के लिए कौन-सा इस्तेमाल करें?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude एक्ज़ीक्यूटेबल',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  vi: {
    planFound: 'Đã tìm thấy gói ChatGPT đã đăng nhập trên máy này. Dùng nó cho AI?',
    usePlan: 'Dùng gói ChatGPT của tôi',
    notNow: 'Để sau',
    none: 'Kết nối AI để viết cùng: gói ChatGPT/Claude hoặc khóa API.',
    setUp: 'Kết nối AI',
    claudeFound: 'Đã tìm thấy gói Claude đã đăng nhập trên máy này. Dùng nó cho AI?',
    useClaude: 'Dùng gói Claude của tôi',
    bothFound:
      'Đã tìm thấy gói ChatGPT và gói Claude đã đăng nhập trên máy này. Dùng gói nào cho AI?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'Tệp thực thi claude',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  tr: {
    planFound:
      'Bu bilgisayarda oturum açılmış bir ChatGPT planı bulundu. Yapay zekâ için kullanılsın mı?',
    usePlan: 'ChatGPT planımı kullan',
    notNow: 'Şimdi değil',
    none: 'Onunla yazmak için bir yapay zekâ bağlayın: ChatGPT/Claude planınız ya da bir API anahtarı.',
    setUp: 'Yapay zekâ bağla',
    claudeFound:
      'Bu bilgisayarda oturum açılmış bir Claude planı bulundu. Yapay zekâ için kullanılsın mı?',
    useClaude: 'Claude planımı kullan',
    bothFound:
      'Bu bilgisayarda oturum açılmış ChatGPT ve Claude planları bulundu. Yapay zekâ için hangisi kullanılsın?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude yürütülebilir dosyası',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  hu: {
    planFound: 'Ezen a gépen bejelentkezett ChatGPT-előfizetést találtunk. Használjuk az MI-hez?',
    usePlan: 'A ChatGPT-előfizetésem használata',
    notNow: 'Most nem',
    none: 'Kapcsolj be egy MI-t, hogy vele írj: ChatGPT/Claude-előfizetéssel vagy API-kulccsal.',
    setUp: 'MI csatlakoztatása',
    claudeFound: 'Ezen a gépen bejelentkezett Claude-előfizetést találtunk. Használjuk az MI-hez?',
    useClaude: 'A Claude-előfizetésem használata',
    bothFound:
      'Ezen a gépen bejelentkezett ChatGPT- és Claude-előfizetést találtunk. Melyiket használjuk az MI-hez?',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude végrehajtható fájl',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
  'zh-TW': {
    planFound: '在這台電腦上找到已登入的 ChatGPT 方案。要用它來驅動 AI 嗎？',
    usePlan: '使用我的 ChatGPT 方案',
    notNow: '暫不',
    none: '連接一個 AI 即可開始用 AI 寫作：ChatGPT/Claude 方案或 API 金鑰。',
    setUp: '連接 AI',
    claudeFound: '在這台電腦上找到已登入的 Claude 方案。要用它來驅動 AI 嗎？',
    useClaude: '使用我的 Claude 方案',
    bothFound: '在這台電腦上找到已登入的 ChatGPT 和 Claude 方案。要用哪一個來驅動 AI？',
    claudeHint:
      'Uses Claude Code installed on this computer. You sign in with Claude Code; usage counts toward your Claude plan.',
    claudePath: 'claude 執行檔',
    chatgptPlan: 'ChatGPT plan',
    claudePlan: 'Claude plan',
    groupPlan: 'Your plan',
    groupFree: 'Free',
    groupKey: 'API key',
    localProvider: 'On this computer (Ollama · LM Studio)',
    openrouterFree: 'OpenRouter (free models)',
    modelAuto: 'Auto (best available)',
  },
}
