import type { Lang } from '@genoffice/i18n'

/**
 * Free ways to connect an AI: OpenRouter sign-in and free models, and local AI
 * (Ollama, LM Studio). Used by Settings › AI Model and the Home setup banner.
 * `{name}` is replaced with the server name (Ollama, LM Studio).
 */
export interface FreeAiStrings {
  /** OpenRouter: sign-in button, in-progress state, cancel, outcomes */
  orSignIn: string
  orWaiting: string
  orCancel: string
  orSignedIn: string
  orFailed: string
  orTimeout: string
  orHint: string
  /** OpenRouter model picker filter */
  freeOnly: string
  /** local AI section in Settings (custom endpoint) */
  localTitle: string
  localHint: string
  localScan: string
  localUse: string
  localNone: string
  localNoModels: string
  getApp: string
  /** Home banner */
  localFound: string
  useLocal: string
  useFree: string
}

export const FREE_AI_STRINGS: Record<Lang, FreeAiStrings> = {
  zh: {
    orSignIn: '使用 OpenRouter 登录',
    orWaiting: '正在等待浏览器中的登录…',
    orCancel: '取消',
    orSignedIn: '已登录，OpenRouter 密钥已保存。',
    orFailed: '登录未完成，请重试。',
    orTimeout: '登录超时，请重试。',
    orHint: '会在你的 OpenRouter 账户中创建一个密钥。免费模型不需要充值。',
    freeOnly: '只显示免费模型',
    localTitle: '这台电脑上的本地 AI',
    localHint: 'Ollama 和 LM Studio 在这台电脑上运行模型，内容不会发送到网上。',
    localScan: '重新检测',
    localUse: '使用',
    localNone: '没有检测到正在运行的本地 AI。请安装并启动 Ollama 或 LM Studio，然后下载一个模型。',
    localNoModels: '{name} 正在运行，但还没有模型。请在 {name} 中下载一个模型，然后重新检测。',
    getApp: '获取 {name}',
    localFound: '在这台电脑上找到了本地 AI。要用它来驱动 AI 吗？内容不会离开这台电脑。',
    useLocal: '使用 {name}',
    useFree: '使用免费模型（OpenRouter）',
  },
  en: {
    orSignIn: 'Sign in with OpenRouter',
    orWaiting: 'Waiting for you to sign in in the browser…',
    orCancel: 'Cancel',
    orSignedIn: 'Signed in. Your OpenRouter key is saved.',
    orFailed: 'Sign-in did not finish. Try again.',
    orTimeout: 'Sign-in timed out. Try again.',
    orHint: 'Creates a key in your OpenRouter account. Free models need no credits.',
    freeOnly: 'Free models only',
    localTitle: 'Local AI on this computer',
    localHint:
      'Ollama and LM Studio run models on this computer. Your text is not sent to the internet.',
    localScan: 'Check again',
    localUse: 'Use',
    localNone:
      'No local AI is running. Install and start Ollama or LM Studio, then download a model.',
    localNoModels:
      '{name} is running but has no models yet. Download one in {name}, then check again.',
    getApp: 'Get {name}',
    localFound:
      'Found local AI on this computer. Use it for chats? Your text stays on this computer.',
    useLocal: 'Use {name}',
    useFree: 'Use free models (OpenRouter)',
  },
  ja: {
    orSignIn: 'OpenRouter でログイン',
    orWaiting: 'ブラウザでのログインを待っています…',
    orCancel: 'キャンセル',
    orSignedIn: 'ログインしました。OpenRouter のキーを保存しました。',
    orFailed: 'ログインが完了しませんでした。もう一度お試しください。',
    orTimeout: 'ログインがタイムアウトしました。もう一度お試しください。',
    orHint: 'OpenRouter アカウントにキーを作成します。無料モデルはクレジットなしで使えます。',
    freeOnly: '無料モデルのみ',
    localTitle: 'このパソコンのローカル AI',
    localHint:
      'Ollama と LM Studio はこのパソコンでモデルを動かします。文章はインターネットに送られません。',
    localScan: 'もう一度確認',
    localUse: '使う',
    localNone:
      '動いているローカル AI が見つかりません。Ollama か LM Studio をインストールして起動し、モデルをダウンロードしてください。',
    localNoModels:
      '{name} は動いていますが、モデルがまだありません。{name} でモデルをダウンロードしてから、もう一度確認してください。',
    getApp: '{name} を入手',
    localFound:
      'このパソコンでローカル AI が見つかりました。AI に使いますか？文章はこのパソコンから出ません。',
    useLocal: '{name} を使う',
    useFree: '無料モデルを使う（OpenRouter）',
  },
  ko: {
    orSignIn: 'OpenRouter로 로그인',
    orWaiting: '브라우저에서 로그인하기를 기다리고 있어요…',
    orCancel: '취소',
    orSignedIn: '로그인했어요. OpenRouter 키를 저장했어요.',
    orFailed: '로그인을 마치지 못했어요. 다시 시도해 주세요.',
    orTimeout: '로그인 시간이 지났어요. 다시 시도해 주세요.',
    orHint: '내 OpenRouter 계정에 키를 만들어요. 무료 모델은 크레딧 없이 쓸 수 있어요.',
    freeOnly: '무료 모델만',
    localTitle: '이 컴퓨터의 로컬 AI',
    localHint: 'Ollama와 LM Studio는 이 컴퓨터에서 모델을 실행해요. 글은 인터넷으로 보내지 않아요.',
    localScan: '다시 확인',
    localUse: '쓰기',
    localNone:
      '실행 중인 로컬 AI를 찾지 못했어요. Ollama나 LM Studio를 설치하고 실행한 뒤 모델을 내려받아 주세요.',
    localNoModels:
      '{name}이(가) 실행 중이지만 아직 모델이 없어요. {name}에서 모델을 내려받은 뒤 다시 확인해 주세요.',
    getApp: '{name} 받기',
    localFound:
      '이 컴퓨터에서 로컬 AI를 찾았어요. 채팅에 쓸까요? 글은 이 컴퓨터 밖으로 나가지 않아요.',
    useLocal: '{name} 쓰기',
    useFree: '무료 모델 쓰기 (OpenRouter)',
  },
  fr: {
    orSignIn: 'Se connecter avec OpenRouter',
    orWaiting: 'En attente de votre connexion dans le navigateur…',
    orCancel: 'Annuler',
    orSignedIn: 'Connecté. Votre clé OpenRouter est enregistrée.',
    orFailed: "La connexion n'a pas abouti. Réessayez.",
    orTimeout: 'La connexion a expiré. Réessayez.',
    orHint:
      'Crée une clé dans votre compte OpenRouter. Les modèles gratuits ne demandent aucun crédit.',
    freeOnly: 'Modèles gratuits uniquement',
    localTitle: 'IA locale sur cet ordinateur',
    localHint:
      "Ollama et LM Studio exécutent les modèles sur cet ordinateur. Votre texte n'est pas envoyé sur Internet.",
    localScan: 'Vérifier à nouveau',
    localUse: 'Utiliser',
    localNone:
      "Aucune IA locale n'est lancée. Installez et lancez Ollama ou LM Studio, puis téléchargez un modèle.",
    localNoModels:
      "{name} est lancé mais n'a pas encore de modèle. Téléchargez-en un dans {name}, puis vérifiez à nouveau.",
    getApp: 'Obtenir {name}',
    localFound:
      "Une IA locale a été trouvée sur cet ordinateur. L'utiliser pour l'IA ? Votre texte reste sur cet ordinateur.",
    useLocal: 'Utiliser {name}',
    useFree: 'Utiliser les modèles gratuits (OpenRouter)',
  },
  de: {
    orSignIn: 'Mit OpenRouter anmelden',
    orWaiting: 'Warte auf Ihre Anmeldung im Browser…',
    orCancel: 'Abbrechen',
    orSignedIn: 'Angemeldet. Ihr OpenRouter-Schlüssel ist gespeichert.',
    orFailed: 'Die Anmeldung wurde nicht abgeschlossen. Versuchen Sie es erneut.',
    orTimeout: 'Die Anmeldung ist abgelaufen. Versuchen Sie es erneut.',
    orHint:
      'Erstellt einen Schlüssel in Ihrem OpenRouter-Konto. Kostenlose Modelle brauchen kein Guthaben.',
    freeOnly: 'Nur kostenlose Modelle',
    localTitle: 'Lokale KI auf diesem Computer',
    localHint:
      'Ollama und LM Studio führen Modelle auf diesem Computer aus. Ihr Text wird nicht ins Internet gesendet.',
    localScan: 'Erneut prüfen',
    localUse: 'Verwenden',
    localNone:
      'Keine lokale KI läuft. Installieren und starten Sie Ollama oder LM Studio und laden Sie dann ein Modell herunter.',
    localNoModels:
      '{name} läuft, hat aber noch kein Modell. Laden Sie eines in {name} herunter und prüfen Sie dann erneut.',
    getApp: '{name} herunterladen',
    localFound:
      'Lokale KI auf diesem Computer gefunden. Für KI verwenden? Ihr Text bleibt auf diesem Computer.',
    useLocal: '{name} verwenden',
    useFree: 'Kostenlose Modelle nutzen (OpenRouter)',
  },
  es: {
    orSignIn: 'Iniciar sesión con OpenRouter',
    orWaiting: 'Esperando a que inicies sesión en el navegador…',
    orCancel: 'Cancelar',
    orSignedIn: 'Sesión iniciada. Tu clave de OpenRouter está guardada.',
    orFailed: 'El inicio de sesión no terminó. Vuelve a intentarlo.',
    orTimeout: 'El inicio de sesión caducó. Vuelve a intentarlo.',
    orHint:
      'Crea una clave en tu cuenta de OpenRouter. Los modelos gratuitos no necesitan créditos.',
    freeOnly: 'Solo modelos gratuitos',
    localTitle: 'IA local en este equipo',
    localHint:
      'Ollama y LM Studio ejecutan los modelos en este equipo. Tu texto no se envía a internet.',
    localScan: 'Comprobar de nuevo',
    localUse: 'Usar',
    localNone:
      'No hay ninguna IA local en marcha. Instala y abre Ollama o LM Studio y descarga un modelo.',
    localNoModels:
      '{name} está en marcha pero aún no tiene modelos. Descarga uno en {name} y vuelve a comprobar.',
    getApp: 'Obtener {name}',
    localFound:
      'Se encontró una IA local en este equipo. ¿Usarla para la IA? Tu texto no sale de este equipo.',
    useLocal: 'Usar {name}',
    useFree: 'Usar modelos gratuitos (OpenRouter)',
  },
  th: {
    orSignIn: 'ลงชื่อเข้าใช้ด้วย OpenRouter',
    orWaiting: 'กำลังรอให้คุณลงชื่อเข้าใช้ในเบราว์เซอร์…',
    orCancel: 'ยกเลิก',
    orSignedIn: 'ลงชื่อเข้าใช้แล้ว บันทึกคีย์ OpenRouter แล้ว',
    orFailed: 'ลงชื่อเข้าใช้ไม่สำเร็จ ลองอีกครั้ง',
    orTimeout: 'หมดเวลาลงชื่อเข้าใช้ ลองอีกครั้ง',
    orHint: 'สร้างคีย์ในบัญชี OpenRouter ของคุณ โมเดลฟรีไม่ต้องใช้เครดิต',
    freeOnly: 'เฉพาะโมเดลฟรี',
    localTitle: 'AI ในเครื่องนี้',
    localHint:
      'Ollama และ LM Studio รันโมเดลบนเครื่องนี้ ข้อความของคุณจะไม่ถูกส่งไปยังอินเทอร์เน็ต',
    localScan: 'ตรวจอีกครั้ง',
    localUse: 'ใช้',
    localNone:
      'ไม่พบ AI ในเครื่องที่กำลังทำงาน ติดตั้งและเปิด Ollama หรือ LM Studio แล้วดาวน์โหลดโมเดล',
    localNoModels: '{name} ทำงานอยู่แต่ยังไม่มีโมเดล ดาวน์โหลดโมเดลใน {name} แล้วตรวจอีกครั้ง',
    getApp: 'ดาวน์โหลด {name}',
    localFound: 'พบ AI ในเครื่องนี้ ใช้สำหรับ AI ไหม ข้อความของคุณจะอยู่ในเครื่องนี้เท่านั้น',
    useLocal: 'ใช้ {name}',
    useFree: 'ใช้โมเดลฟรี (OpenRouter)',
  },
  id: {
    orSignIn: 'Masuk dengan OpenRouter',
    orWaiting: 'Menunggu Anda masuk di browser…',
    orCancel: 'Batal',
    orSignedIn: 'Sudah masuk. Kunci OpenRouter Anda tersimpan.',
    orFailed: 'Proses masuk tidak selesai. Coba lagi.',
    orTimeout: 'Waktu masuk habis. Coba lagi.',
    orHint: 'Membuat kunci di akun OpenRouter Anda. Model gratis tidak memerlukan kredit.',
    freeOnly: 'Hanya model gratis',
    localTitle: 'AI lokal di komputer ini',
    localHint:
      'Ollama dan LM Studio menjalankan model di komputer ini. Teks Anda tidak dikirim ke internet.',
    localScan: 'Periksa lagi',
    localUse: 'Gunakan',
    localNone:
      'Tidak ada AI lokal yang berjalan. Pasang dan jalankan Ollama atau LM Studio, lalu unduh model.',
    localNoModels:
      '{name} berjalan tetapi belum punya model. Unduh model di {name}, lalu periksa lagi.',
    getApp: 'Dapatkan {name}',
    localFound:
      'AI lokal ditemukan di komputer ini. Gunakan untuk AI? Teks Anda tetap di komputer ini.',
    useLocal: 'Gunakan {name}',
    useFree: 'Gunakan model gratis (OpenRouter)',
  },
  ru: {
    orSignIn: 'Войти через OpenRouter',
    orWaiting: 'Ждём, пока вы войдёте в браузере…',
    orCancel: 'Отмена',
    orSignedIn: 'Вход выполнен. Ключ OpenRouter сохранён.',
    orFailed: 'Вход не завершён. Попробуйте ещё раз.',
    orTimeout: 'Время входа истекло. Попробуйте ещё раз.',
    orHint: 'Создаёт ключ в вашем аккаунте OpenRouter. Бесплатным моделям баланс не нужен.',
    freeOnly: 'Только бесплатные модели',
    localTitle: 'Локальный ИИ на этом компьютере',
    localHint:
      'Ollama и LM Studio запускают модели на этом компьютере. Ваш текст не отправляется в интернет.',
    localScan: 'Проверить снова',
    localUse: 'Использовать',
    localNone:
      'Локальный ИИ не запущен. Установите и запустите Ollama или LM Studio, затем скачайте модель.',
    localNoModels:
      '{name} запущен, но моделей пока нет. Скачайте модель в {name} и проверьте снова.',
    getApp: 'Скачать {name}',
    localFound:
      'На этом компьютере найден локальный ИИ. Использовать его? Текст не покинет этот компьютер.',
    useLocal: 'Использовать {name}',
    useFree: 'Бесплатные модели (OpenRouter)',
  },
  ar: {
    orSignIn: 'تسجيل الدخول باستخدام OpenRouter',
    orWaiting: 'في انتظار تسجيل دخولك في المتصفح…',
    orCancel: 'إلغاء',
    orSignedIn: 'تم تسجيل الدخول وحُفظ مفتاح OpenRouter.',
    orFailed: 'لم يكتمل تسجيل الدخول. حاول مرة أخرى.',
    orTimeout: 'انتهت مهلة تسجيل الدخول. حاول مرة أخرى.',
    orHint: 'ينشئ مفتاحًا في حسابك على OpenRouter. لا تحتاج النماذج المجانية إلى رصيد.',
    freeOnly: 'النماذج المجانية فقط',
    localTitle: 'ذكاء اصطناعي محلي على هذا الكمبيوتر',
    localHint: 'يشغّل Ollama وLM Studio النماذج على هذا الكمبيوتر. لا يُرسل نصك إلى الإنترنت.',
    localScan: 'تحقق مرة أخرى',
    localUse: 'استخدام',
    localNone: 'لا يعمل أي ذكاء اصطناعي محلي. ثبّت Ollama أو LM Studio وشغّله، ثم نزّل نموذجًا.',
    localNoModels:
      '{name} يعمل لكن لا يحتوي على نماذج بعد. نزّل نموذجًا في {name} ثم تحقق مرة أخرى.',
    getApp: 'تنزيل {name}',
    localFound:
      'عُثر على ذكاء اصطناعي محلي على هذا الكمبيوتر. هل تريد استخدامه؟ يبقى نصك على هذا الكمبيوتر.',
    useLocal: 'استخدام {name}',
    useFree: 'استخدام النماذج المجانية (OpenRouter)',
  },
  pt: {
    orSignIn: 'Entrar com o OpenRouter',
    orWaiting: 'À espera de que entre no navegador…',
    orCancel: 'Cancelar',
    orSignedIn: 'Sessão iniciada. A sua chave do OpenRouter foi guardada.',
    orFailed: 'O início de sessão não terminou. Tente de novo.',
    orTimeout: 'O início de sessão expirou. Tente de novo.',
    orHint:
      'Cria uma chave na sua conta OpenRouter. Os modelos gratuitos não precisam de créditos.',
    freeOnly: 'Só modelos gratuitos',
    localTitle: 'IA local neste computador',
    localHint:
      'O Ollama e o LM Studio executam modelos neste computador. O seu texto não é enviado para a internet.',
    localScan: 'Verificar de novo',
    localUse: 'Usar',
    localNone:
      'Nenhuma IA local está em execução. Instale e abra o Ollama ou o LM Studio e transfira um modelo.',
    localNoModels:
      'O {name} está em execução mas ainda não tem modelos. Transfira um no {name} e verifique de novo.',
    getApp: 'Obter o {name}',
    localFound:
      'Foi encontrada uma IA local neste computador. Usá-la para a IA? O seu texto fica neste computador.',
    useLocal: 'Usar o {name}',
    useFree: 'Usar modelos gratuitos (OpenRouter)',
  },
  it: {
    orSignIn: 'Accedi con OpenRouter',
    orWaiting: 'In attesa del tuo accesso nel browser…',
    orCancel: 'Annulla',
    orSignedIn: 'Accesso eseguito. La chiave OpenRouter è salvata.',
    orFailed: "L'accesso non è stato completato. Riprova.",
    orTimeout: "L'accesso è scaduto. Riprova.",
    orHint:
      'Crea una chiave nel tuo account OpenRouter. I modelli gratuiti non richiedono crediti.',
    freeOnly: 'Solo modelli gratuiti',
    localTitle: 'IA locale su questo computer',
    localHint:
      'Ollama e LM Studio eseguono i modelli su questo computer. Il tuo testo non viene inviato su Internet.',
    localScan: 'Controlla di nuovo',
    localUse: 'Usa',
    localNone:
      'Nessuna IA locale è in esecuzione. Installa e avvia Ollama o LM Studio, poi scarica un modello.',
    localNoModels:
      '{name} è in esecuzione ma non ha ancora modelli. Scaricane uno in {name}, poi controlla di nuovo.',
    getApp: 'Scarica {name}',
    localFound:
      "Trovata un'IA locale su questo computer. Usarla per l'IA? Il tuo testo resta su questo computer.",
    useLocal: 'Usa {name}',
    useFree: 'Usa modelli gratuiti (OpenRouter)',
  },
  pl: {
    orSignIn: 'Zaloguj się przez OpenRouter',
    orWaiting: 'Czekam, aż zalogujesz się w przeglądarce…',
    orCancel: 'Anuluj',
    orSignedIn: 'Zalogowano. Klucz OpenRouter został zapisany.',
    orFailed: 'Logowanie się nie zakończyło. Spróbuj ponownie.',
    orTimeout: 'Czas logowania minął. Spróbuj ponownie.',
    orHint: 'Tworzy klucz na Twoim koncie OpenRouter. Darmowe modele nie wymagają środków.',
    freeOnly: 'Tylko darmowe modele',
    localTitle: 'Lokalna AI na tym komputerze',
    localHint:
      'Ollama i LM Studio uruchamiają modele na tym komputerze. Twój tekst nie trafia do internetu.',
    localScan: 'Sprawdź ponownie',
    localUse: 'Użyj',
    localNone:
      'Nie działa żadna lokalna AI. Zainstaluj i uruchom Ollama lub LM Studio, a potem pobierz model.',
    localNoModels:
      '{name} działa, ale nie ma jeszcze modeli. Pobierz model w {name} i sprawdź ponownie.',
    getApp: 'Pobierz {name}',
    localFound:
      'Znaleziono lokalną AI na tym komputerze. Użyć jej? Twój tekst zostaje na tym komputerze.',
    useLocal: 'Użyj {name}',
    useFree: 'Użyj darmowych modeli (OpenRouter)',
  },
  cs: {
    orSignIn: 'Přihlásit se přes OpenRouter',
    orWaiting: 'Čekám na vaše přihlášení v prohlížeči…',
    orCancel: 'Zrušit',
    orSignedIn: 'Přihlášeno. Klíč OpenRouter je uložen.',
    orFailed: 'Přihlášení se nedokončilo. Zkuste to znovu.',
    orTimeout: 'Čas na přihlášení vypršel. Zkuste to znovu.',
    orHint: 'Vytvoří klíč ve vašem účtu OpenRouter. Bezplatné modely nepotřebují kredit.',
    freeOnly: 'Jen bezplatné modely',
    localTitle: 'Místní AI na tomto počítači',
    localHint:
      'Ollama a LM Studio spouštějí modely na tomto počítači. Váš text se neodesílá na internet.',
    localScan: 'Zkontrolovat znovu',
    localUse: 'Použít',
    localNone:
      'Neběží žádná místní AI. Nainstalujte a spusťte Ollama nebo LM Studio a stáhněte model.',
    localNoModels:
      '{name} běží, ale zatím nemá žádný model. Stáhněte model v {name} a zkontrolujte znovu.',
    getApp: 'Získat {name}',
    localFound:
      'Na tomto počítači byla nalezena místní AI. Použít ji? Váš text zůstane na tomto počítači.',
    useLocal: 'Použít {name}',
    useFree: 'Použít bezplatné modely (OpenRouter)',
  },
  nl: {
    orSignIn: 'Inloggen met OpenRouter',
    orWaiting: 'Wachten tot je inlogt in de browser…',
    orCancel: 'Annuleren',
    orSignedIn: 'Ingelogd. Je OpenRouter-sleutel is opgeslagen.',
    orFailed: 'Inloggen is niet voltooid. Probeer het opnieuw.',
    orTimeout: 'Inloggen is verlopen. Probeer het opnieuw.',
    orHint: 'Maakt een sleutel in je OpenRouter-account. Gratis modellen hebben geen tegoed nodig.',
    freeOnly: 'Alleen gratis modellen',
    localTitle: 'Lokale AI op deze computer',
    localHint:
      'Ollama en LM Studio draaien modellen op deze computer. Je tekst gaat niet naar internet.',
    localScan: 'Opnieuw controleren',
    localUse: 'Gebruiken',
    localNone:
      'Er draait geen lokale AI. Installeer en start Ollama of LM Studio en download daarna een model.',
    localNoModels:
      '{name} draait maar heeft nog geen modellen. Download er een in {name} en controleer opnieuw.',
    getApp: '{name} downloaden',
    localFound:
      'Lokale AI gevonden op deze computer. Gebruiken voor AI? Je tekst blijft op deze computer.',
    useLocal: '{name} gebruiken',
    useFree: 'Gratis modellen gebruiken (OpenRouter)',
  },
  ms: {
    orSignIn: 'Log masuk dengan OpenRouter',
    orWaiting: 'Menunggu anda log masuk dalam pelayar…',
    orCancel: 'Batal',
    orSignedIn: 'Sudah log masuk. Kunci OpenRouter anda disimpan.',
    orFailed: 'Log masuk tidak selesai. Cuba lagi.',
    orTimeout: 'Masa log masuk tamat. Cuba lagi.',
    orHint: 'Mencipta kunci dalam akaun OpenRouter anda. Model percuma tidak memerlukan kredit.',
    freeOnly: 'Model percuma sahaja',
    localTitle: 'AI setempat pada komputer ini',
    localHint:
      'Ollama dan LM Studio menjalankan model pada komputer ini. Teks anda tidak dihantar ke internet.',
    localScan: 'Semak semula',
    localUse: 'Guna',
    localNone:
      'Tiada AI setempat yang berjalan. Pasang dan jalankan Ollama atau LM Studio, kemudian muat turun model.',
    localNoModels:
      '{name} sedang berjalan tetapi belum ada model. Muat turun model dalam {name}, kemudian semak semula.',
    getApp: 'Dapatkan {name}',
    localFound:
      'AI setempat ditemui pada komputer ini. Gunakan untuk AI? Teks anda kekal pada komputer ini.',
    useLocal: 'Guna {name}',
    useFree: 'Guna model percuma (OpenRouter)',
  },
  he: {
    orSignIn: 'התחברות עם OpenRouter',
    orWaiting: 'ממתינים להתחברות שלך בדפדפן…',
    orCancel: 'ביטול',
    orSignedIn: 'התחברת. מפתח OpenRouter נשמר.',
    orFailed: 'ההתחברות לא הושלמה. נסו שוב.',
    orTimeout: 'זמן ההתחברות עבר. נסו שוב.',
    orHint: 'יוצר מפתח בחשבון OpenRouter שלך. מודלים חינמיים לא דורשים קרדיט.',
    freeOnly: 'מודלים חינמיים בלבד',
    localTitle: 'בינה מלאכותית מקומית במחשב הזה',
    localHint: 'Ollama ו-LM Studio מריצים מודלים במחשב הזה. הטקסט שלך לא נשלח לאינטרנט.',
    localScan: 'בדיקה חוזרת',
    localUse: 'שימוש',
    localNone:
      'לא פועלת בינה מלאכותית מקומית. התקינו והפעילו את Ollama או LM Studio, ואז הורידו מודל.',
    localNoModels: '{name} פועל אבל עדיין אין בו מודלים. הורידו מודל ב-{name} ובדקו שוב.',
    getApp: 'הורדת {name}',
    localFound: 'נמצאה בינה מלאכותית מקומית במחשב הזה. להשתמש בה? הטקסט שלך נשאר במחשב הזה.',
    useLocal: 'שימוש ב-{name}',
    useFree: 'שימוש במודלים חינמיים (OpenRouter)',
  },
  hi: {
    orSignIn: 'OpenRouter से साइन इन करें',
    orWaiting: 'ब्राउज़र में आपके साइन इन करने का इंतज़ार है…',
    orCancel: 'रद्द करें',
    orSignedIn: 'साइन इन हो गया। आपकी OpenRouter कुंजी सहेज ली गई है।',
    orFailed: 'साइन इन पूरा नहीं हुआ। फिर कोशिश करें।',
    orTimeout: 'साइन इन का समय खत्म हो गया। फिर कोशिश करें।',
    orHint: 'आपके OpenRouter खाते में एक कुंजी बनाता है। मुफ़्त मॉडल के लिए क्रेडिट नहीं चाहिए।',
    freeOnly: 'केवल मुफ़्त मॉडल',
    localTitle: 'इस कंप्यूटर पर लोकल AI',
    localHint:
      'Ollama और LM Studio इसी कंप्यूटर पर मॉडल चलाते हैं। आपका टेक्स्ट इंटरनेट पर नहीं भेजा जाता।',
    localScan: 'फिर से जाँचें',
    localUse: 'इस्तेमाल करें',
    localNone:
      'कोई लोकल AI नहीं चल रहा है। Ollama या LM Studio इंस्टॉल करके चलाएँ, फिर एक मॉडल डाउनलोड करें।',
    localNoModels:
      '{name} चल रहा है पर अभी उसमें कोई मॉडल नहीं है। {name} में एक मॉडल डाउनलोड करें, फिर से जाँचें।',
    getApp: '{name} पाएँ',
    localFound:
      'इस कंप्यूटर पर लोकल AI मिला। क्या इसे AI के लिए इस्तेमाल करें? आपका टेक्स्ट इसी कंप्यूटर पर रहता है।',
    useLocal: '{name} इस्तेमाल करें',
    useFree: 'मुफ़्त मॉडल इस्तेमाल करें (OpenRouter)',
  },
  vi: {
    orSignIn: 'Đăng nhập bằng OpenRouter',
    orWaiting: 'Đang chờ bạn đăng nhập trong trình duyệt…',
    orCancel: 'Hủy',
    orSignedIn: 'Đã đăng nhập. Khóa OpenRouter của bạn đã được lưu.',
    orFailed: 'Đăng nhập chưa hoàn tất. Hãy thử lại.',
    orTimeout: 'Đăng nhập đã hết thời gian. Hãy thử lại.',
    orHint: 'Tạo một khóa trong tài khoản OpenRouter của bạn. Mô hình miễn phí không cần tín dụng.',
    freeOnly: 'Chỉ mô hình miễn phí',
    localTitle: 'AI cục bộ trên máy tính này',
    localHint:
      'Ollama và LM Studio chạy mô hình trên máy tính này. Văn bản của bạn không được gửi lên internet.',
    localScan: 'Kiểm tra lại',
    localUse: 'Dùng',
    localNone:
      'Không có AI cục bộ nào đang chạy. Hãy cài và mở Ollama hoặc LM Studio, rồi tải một mô hình.',
    localNoModels:
      '{name} đang chạy nhưng chưa có mô hình. Hãy tải một mô hình trong {name}, rồi kiểm tra lại.',
    getApp: 'Tải {name}',
    localFound:
      'Đã tìm thấy AI cục bộ trên máy tính này. Dùng nó cho AI? Văn bản của bạn ở lại trên máy tính này.',
    useLocal: 'Dùng {name}',
    useFree: 'Dùng mô hình miễn phí (OpenRouter)',
  },
  tr: {
    orSignIn: 'OpenRouter ile oturum aç',
    orWaiting: 'Tarayıcıda oturum açmanız bekleniyor…',
    orCancel: 'İptal',
    orSignedIn: 'Oturum açıldı. OpenRouter anahtarınız kaydedildi.',
    orFailed: 'Oturum açma tamamlanmadı. Yeniden deneyin.',
    orTimeout: 'Oturum açma zaman aşımına uğradı. Yeniden deneyin.',
    orHint: 'OpenRouter hesabınızda bir anahtar oluşturur. Ücretsiz modeller kredi gerektirmez.',
    freeOnly: 'Yalnızca ücretsiz modeller',
    localTitle: 'Bu bilgisayardaki yerel yapay zekâ',
    localHint:
      'Ollama ve LM Studio modelleri bu bilgisayarda çalıştırır. Metniniz internete gönderilmez.',
    localScan: 'Yeniden kontrol et',
    localUse: 'Kullan',
    localNone:
      'Çalışan yerel yapay zekâ yok. Ollama veya LM Studio’yu kurup açın, ardından bir model indirin.',
    localNoModels:
      '{name} çalışıyor ama henüz modeli yok. {name} içinde bir model indirip yeniden kontrol edin.',
    getApp: '{name} indir',
    localFound:
      'Bu bilgisayarda yerel yapay zekâ bulundu. Yapay zekâ için kullanılsın mı? Metniniz bu bilgisayarda kalır.',
    useLocal: '{name} kullan',
    useFree: 'Ücretsiz modelleri kullan (OpenRouter)',
  },
  hu: {
    orSignIn: 'Bejelentkezés OpenRouterrel',
    orWaiting: 'Várakozás a böngészőben történő bejelentkezésre…',
    orCancel: 'Mégse',
    orSignedIn: 'Bejelentkezve. Az OpenRouter-kulcs mentve.',
    orFailed: 'A bejelentkezés nem fejeződött be. Próbálja újra.',
    orTimeout: 'A bejelentkezés időkorlátja lejárt. Próbálja újra.',
    orHint: 'Kulcsot hoz létre az OpenRouter-fiókjában. Az ingyenes modellekhez nem kell kredit.',
    freeOnly: 'Csak ingyenes modellek',
    localTitle: 'Helyi MI ezen a számítógépen',
    localHint:
      'Az Ollama és az LM Studio ezen a számítógépen futtatja a modelleket. A szöveg nem kerül az internetre.',
    localScan: 'Újraellenőrzés',
    localUse: 'Használat',
    localNone:
      'Nem fut helyi MI. Telepítse és indítsa el az Ollamát vagy az LM Studiót, majd töltsön le egy modellt.',
    localNoModels:
      'A(z) {name} fut, de még nincs modellje. Töltsön le egyet a(z) {name} alkalmazásban, majd ellenőrizze újra.',
    getApp: '{name} letöltése',
    localFound:
      'Helyi MI-t találtunk ezen a számítógépen. Használja az MI-hez? A szöveg ezen a számítógépen marad.',
    useLocal: '{name} használata',
    useFree: 'Ingyenes modellek használata (OpenRouter)',
  },
  'zh-TW': {
    orSignIn: '使用 OpenRouter 登入',
    orWaiting: '正在等待你在瀏覽器中登入…',
    orCancel: '取消',
    orSignedIn: '已登入，OpenRouter 金鑰已儲存。',
    orFailed: '登入未完成，請再試一次。',
    orTimeout: '登入逾時，請再試一次。',
    orHint: '會在你的 OpenRouter 帳戶中建立一組金鑰。免費模型不需要加值。',
    freeOnly: '只顯示免費模型',
    localTitle: '這台電腦上的本機 AI',
    localHint: 'Ollama 和 LM Studio 在這台電腦上執行模型，內容不會傳送到網路上。',
    localScan: '重新偵測',
    localUse: '使用',
    localNone: '沒有偵測到正在執行的本機 AI。請安裝並啟動 Ollama 或 LM Studio，然後下載一個模型。',
    localNoModels: '{name} 正在執行，但還沒有模型。請在 {name} 中下載一個模型，然後重新偵測。',
    getApp: '取得 {name}',
    localFound: '在這台電腦上找到了本機 AI。要用它來驅動 AI 嗎？內容不會離開這台電腦。',
    useLocal: '使用 {name}',
    useFree: '使用免費模型（OpenRouter）',
  },
}

/** fill `{name}` placeholders */
export function withName(text: string, name: string): string {
  return text.split('{name}').join(name)
}
