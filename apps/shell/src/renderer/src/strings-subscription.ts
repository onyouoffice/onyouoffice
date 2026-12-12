import type { Lang } from '@genoffice/i18n'

/**
 * Subscription connection card (Settings › AI Model, first-run entry point):
 * connect a ChatGPT plan through Codex, or a Google AI plan through Google
 * Antigravity (agy), without a terminal. `{name}` is the
 * plan's brand (ChatGPT) and `{account}` the signed-in email or plan name.
 */
export interface SubscriptionStrings {
  /** states */
  checking: string
  missingCodex: string
  /** the official Codex page was opened instead of an in-app install */
  codexPageOpened: string
  signedOut: string
  connectedAs: string
  connected: string
  metered: string
  error: string
  /** progress and outcomes */
  waiting: string
  signInFailed: string
  signOutFailed: string
  testing: string
  testOk: string
  testFailed: string
  /** buttons */
  install: string
  signIn: string
  signOut: string
  test: string
  cancel: string
  openBrowser: string
  checkAgain: string
  /** Google AI plan (Google Antigravity, agy) */
  googlePlan: string
  missingAntigravity: string
  /** the official Antigravity page was opened instead of an in-app install */
  antigravityPageOpened: string
  /** signed in with a Google account that has no Google AI plan */
  meteredGoogle: string
  /** under the provider picker */
  antigravityHint: string
  /** the CLI path field */
  agyPath: string
  agyPathHint: string
  agyPathPlaceholder: string
  /** the pane's own Test is one-shot; the plan card runs an interactive test */
  paneTestHint: string
}

export const SUBSCRIPTION_STRINGS: Record<Lang, SubscriptionStrings> = {
  zh: {
    checking: '正在检查…',
    missingCodex: '尚未安装 Codex。从官方页面安装后，再检查一次。',
    codexPageOpened: '已打开 Codex 官方页面。安装完成后点击“再次检查”。',
    signedOut: '已安装，但尚未登录。在浏览器中用你的 {name} 账号登录。',
    connectedAs: '已登录：{account}',
    connected: '已登录。',
    metered: '当前使用的是 API 密钥而不是方案。请退出登录，再用你的 {name} 账号登录。',
    error: '无法读取登录状态。请再次检查，或重新安装。',
    waiting: '请在浏览器中完成登录…',
    signInFailed: '登录未完成，请重试。',
    signOutFailed: '无法退出登录，请重试。',
    testing: '正在测试…',
    testOk: '你的方案已回复。',
    testFailed: '测试失败。请重新登录或稍后再试。',
    install: '安装',
    signIn: '登录',
    signOut: '退出登录',
    test: '测试',
    cancel: '取消',
    openBrowser: '打开登录页面',
    checkAgain: '再次检查',
    googlePlan: 'Google AI 方案',
    missingAntigravity: '尚未安装 Google Antigravity，或版本过旧。从官方页面安装后，再检查一次。',
    antigravityPageOpened: '已打开 Google Antigravity 官方页面。安装完成后点击“再次检查”。',
    meteredGoogle: '此 Google 账号没有 Google AI 方案。请退出登录，再用已开通方案的账号登录。',
    antigravityHint:
      '使用本机已安装的 Google Antigravity（agy）。用 Google 账号登录，用量计入你的 Google AI 方案。仅支持聊天对话。',
    agyPath: 'Antigravity CLI 路径',
    agyPathHint: '留空则自动查找 agy。仅当它安装在其他位置时，才设置绝对路径。',
    agyPathPlaceholder: '自动查找',
    paneTestHint: '请使用上方 Google AI 方案卡片中的“测试”。',
  },
  en: {
    checking: 'Checking…',
    missingCodex: 'Codex is not installed. Install it from the official page, then check again.',
    codexPageOpened: 'The official Codex page is open. After installing, select Check again.',
    signedOut: 'Installed, not signed in. Sign in with your {name} account in the browser.',
    connectedAs: 'Signed in as {account}.',
    connected: 'Signed in.',
    metered:
      'Signed in with an API key, not a plan. Sign out, then sign in with your {name} account.',
    error: 'Could not read the sign-in state. Check again, or install again.',
    waiting: 'Finish signing in in your browser…',
    signInFailed: 'Sign-in did not finish. Try again.',
    signOutFailed: 'Could not sign out. Try again.',
    testing: 'Testing…',
    testOk: 'Your plan answered.',
    testFailed: 'The test failed. Sign in again, or try later.',
    install: 'Install',
    signIn: 'Sign in',
    signOut: 'Sign out',
    test: 'Test',
    cancel: 'Cancel',
    openBrowser: 'Open sign-in page',
    checkAgain: 'Check again',
    googlePlan: 'Google AI plan',
    missingAntigravity:
      'Google Antigravity is not installed or is out of date. Install it from the official page, then check again.',
    antigravityPageOpened:
      'The official Google Antigravity page is open. After installing, select Check again.',
    meteredGoogle:
      'This Google account is not on a Google AI plan. Sign out, then sign in with an account that has one.',
    antigravityHint:
      'Uses Google Antigravity (agy) installed on this computer. You sign in with Google; usage counts toward your Google AI plan. Chat turns only.',
    agyPath: 'Antigravity CLI path',
    agyPathHint:
      'Leave empty to find agy automatically. Set an absolute path only if it is installed somewhere else.',
    agyPathPlaceholder: 'Find automatically',
    paneTestHint: 'Use Test on the Google AI plan card above.',
  },
  ja: {
    checking: '確認しています…',
    missingCodex:
      'Codex がインストールされていません。公式ページからインストールして、もう一度確認してください。',
    codexPageOpened:
      'Codex の公式ページを開きました。インストールしたら「もう一度確認」を選んでください。',
    signedOut:
      'インストール済みですが、ログインしていません。ブラウザで {name} アカウントにログインしてください。',
    connectedAs: '{account} でログイン中です。',
    connected: 'ログイン中です。',
    metered:
      'プランではなく API キーでログインしています。ログアウトしてから {name} アカウントでログインしてください。',
    error: 'ログイン状態を読み取れませんでした。もう一度確認するか、インストールし直してください。',
    waiting: 'ブラウザでログインを完了してください…',
    signInFailed: 'ログインが完了しませんでした。もう一度お試しください。',
    signOutFailed: 'ログアウトできませんでした。もう一度お試しください。',
    testing: 'テストしています…',
    testOk: 'プランから応答がありました。',
    testFailed: 'テストに失敗しました。ログインし直すか、しばらくしてからお試しください。',
    install: 'インストール',
    signIn: 'ログイン',
    signOut: 'ログアウト',
    test: 'テスト',
    cancel: 'キャンセル',
    openBrowser: 'ログインページを開く',
    checkAgain: 'もう一度確認',
    googlePlan: 'Google AI プラン',
    missingAntigravity:
      'Google Antigravity がインストールされていないか、バージョンが古くなっています。公式ページからインストールして、もう一度確認してください。',
    antigravityPageOpened:
      'Google Antigravity の公式ページを開きました。インストールしたら「もう一度確認」を選んでください。',
    meteredGoogle:
      'この Google アカウントは Google AI プランに加入していません。ログアウトしてから、プランのあるアカウントでログインしてください。',
    antigravityHint:
      'このコンピューターにインストールされた Google Antigravity（agy）を使います。Google でログインし、使用量は Google AI プランに含まれます。チャットのみ対応です。',
    agyPath: 'Antigravity CLI のパス',
    agyPathHint:
      '空のままにすると agy を自動で探します。別の場所にインストールした場合のみ、絶対パスを指定してください。',
    agyPathPlaceholder: '自動で探す',
    paneTestHint: '上の Google AI プランのカードで「テスト」を使ってください。',
  },
  ko: {
    checking: '확인하고 있어요…',
    missingCodex: 'Codex가 설치되어 있지 않아요. 공식 페이지에서 설치한 뒤 다시 확인하세요.',
    codexPageOpened: 'Codex 공식 페이지를 열었어요. 설치한 뒤 다시 확인을 누르세요.',
    signedOut: '설치되어 있지만 로그인하지 않았어요. 브라우저에서 {name} 계정으로 로그인하세요.',
    connectedAs: '로그인됨: {account}',
    connected: '로그인했어요.',
    metered:
      '플랜이 아니라 API 키로 로그인되어 있어요. 로그아웃한 뒤 {name} 계정으로 로그인하세요.',
    error: '로그인 상태를 읽지 못했어요. 다시 확인하거나 다시 설치하세요.',
    waiting: '브라우저에서 로그인을 마치세요…',
    signInFailed: '로그인을 마치지 못했어요. 다시 시도하세요.',
    signOutFailed: '로그아웃하지 못했어요. 다시 시도하세요.',
    testing: '테스트하고 있어요…',
    testOk: '플랜이 응답했어요.',
    testFailed: '테스트에 실패했어요. 다시 로그인하거나 잠시 후 시도하세요.',
    install: '설치',
    signIn: '로그인',
    signOut: '로그아웃',
    test: '테스트',
    cancel: '취소',
    openBrowser: '로그인 페이지 열기',
    checkAgain: '다시 확인',
    googlePlan: 'Google AI 플랜',
    missingAntigravity:
      'Google Antigravity가 설치되어 있지 않거나 버전이 오래됐어요. 공식 페이지에서 설치한 뒤 다시 확인하세요.',
    antigravityPageOpened:
      'Google Antigravity 공식 페이지를 열었어요. 설치한 뒤 다시 확인을 누르세요.',
    meteredGoogle:
      '이 Google 계정은 Google AI 플랜을 쓰고 있지 않아요. 로그아웃한 뒤 플랜이 있는 계정으로 로그인하세요.',
    antigravityHint:
      '이 컴퓨터에 설치된 Google Antigravity(agy)를 사용해요. Google로 로그인하며, 사용량은 Google AI 플랜에 포함돼요. 채팅 턴만 지원해요.',
    agyPath: 'Antigravity CLI 경로',
    agyPathHint:
      '비워 두면 agy를 자동으로 찾아요. 다른 위치에 설치했을 때만 절대 경로를 지정하세요.',
    agyPathPlaceholder: '자동으로 찾기',
    paneTestHint: '위의 Google AI 플랜 카드에서 테스트를 사용하세요.',
  },
  fr: {
    checking: 'Vérification…',
    missingCodex:
      'Codex n’est pas installé. Installez-le depuis la page officielle, puis vérifiez à nouveau.',
    codexPageOpened:
      'La page officielle de Codex est ouverte. Après l’installation, choisissez Vérifier à nouveau.',
    signedOut:
      'Installé, mais non connecté. Connectez-vous avec votre compte {name} dans le navigateur.',
    connectedAs: 'Connecté en tant que {account}.',
    connected: 'Connecté.',
    metered:
      'Connecté avec une clé API, pas un abonnement. Déconnectez-vous, puis connectez-vous avec votre compte {name}.',
    error: 'Impossible de lire l’état de connexion. Vérifiez à nouveau ou réinstallez.',
    waiting: 'Terminez la connexion dans votre navigateur…',
    signInFailed: 'La connexion n’a pas abouti. Réessayez.',
    signOutFailed: 'Impossible de se déconnecter. Réessayez.',
    testing: 'Test en cours…',
    testOk: 'Votre abonnement a répondu.',
    testFailed: 'Le test a échoué. Reconnectez-vous ou réessayez plus tard.',
    install: 'Installer',
    signIn: 'Se connecter',
    signOut: 'Se déconnecter',
    test: 'Tester',
    cancel: 'Annuler',
    openBrowser: 'Ouvrir la page de connexion',
    checkAgain: 'Vérifier à nouveau',
    googlePlan: 'Abonnement Google AI',
    missingAntigravity:
      'Google Antigravity n’est pas installé ou n’est pas à jour. Installez-le depuis la page officielle, puis vérifiez à nouveau.',
    antigravityPageOpened:
      'La page officielle de Google Antigravity est ouverte. Après l’installation, choisissez Vérifier à nouveau.',
    meteredGoogle:
      'Ce compte Google n’a pas d’abonnement Google AI. Déconnectez-vous, puis connectez-vous avec un compte qui en a un.',
    antigravityHint:
      'Utilise Google Antigravity (agy) installé sur cet ordinateur. Vous vous connectez avec Google ; l’utilisation est comptée dans votre abonnement Google AI. Tours de discussion uniquement.',
    agyPath: 'Chemin de la CLI Antigravity',
    agyPathHint:
      'Laissez vide pour trouver agy automatiquement. Indiquez un chemin absolu uniquement s’il est installé ailleurs.',
    agyPathPlaceholder: 'Détection automatique',
    paneTestHint: 'Utilisez Tester sur la carte Abonnement Google AI ci-dessus.',
  },
  de: {
    checking: 'Wird geprüft…',
    missingCodex:
      'Codex ist nicht installiert. Installiere es über die offizielle Seite und prüfe dann erneut.',
    codexPageOpened:
      'Die offizielle Codex-Seite ist geöffnet. Wähle nach der Installation „Erneut prüfen“.',
    signedOut:
      'Installiert, aber nicht angemeldet. Melde dich im Browser mit deinem {name}-Konto an.',
    connectedAs: 'Angemeldet als {account}.',
    connected: 'Angemeldet.',
    metered:
      'Mit einem API-Schlüssel angemeldet, nicht mit einem Abo. Melde dich ab und dann mit deinem {name}-Konto an.',
    error: 'Der Anmeldestatus konnte nicht gelesen werden. Prüfe erneut oder installiere neu.',
    waiting: 'Schließe die Anmeldung im Browser ab…',
    signInFailed: 'Die Anmeldung wurde nicht abgeschlossen. Versuche es erneut.',
    signOutFailed: 'Abmelden fehlgeschlagen. Versuche es erneut.',
    testing: 'Wird getestet…',
    testOk: 'Dein Abo hat geantwortet.',
    testFailed: 'Der Test ist fehlgeschlagen. Melde dich erneut an oder versuche es später.',
    install: 'Installieren',
    signIn: 'Anmelden',
    signOut: 'Abmelden',
    test: 'Testen',
    cancel: 'Abbrechen',
    openBrowser: 'Anmeldeseite öffnen',
    checkAgain: 'Erneut prüfen',
    googlePlan: 'Google-AI-Abo',
    missingAntigravity:
      'Google Antigravity ist nicht installiert oder veraltet. Installiere es über die offizielle Seite und prüfe dann erneut.',
    antigravityPageOpened:
      'Die offizielle Google-Antigravity-Seite ist geöffnet. Wähle nach der Installation „Erneut prüfen“.',
    meteredGoogle:
      'Dieses Google-Konto hat kein Google-AI-Abo. Melde dich ab und dann mit einem Konto an, das eines hat.',
    antigravityHint:
      'Verwendet das auf diesem Computer installierte Google Antigravity (agy). Du meldest dich mit Google an; die Nutzung wird auf dein Google-AI-Abo angerechnet. Nur Chat-Runden.',
    agyPath: 'Pfad der Antigravity-CLI',
    agyPathHint:
      'Leer lassen, um agy automatisch zu finden. Gib nur dann einen absoluten Pfad an, wenn es an einem anderen Ort installiert ist.',
    agyPathPlaceholder: 'Automatisch suchen',
    paneTestHint: 'Verwende „Testen“ auf der Karte „Google-AI-Abo“ oben.',
  },
  es: {
    checking: 'Comprobando…',
    missingCodex:
      'Codex no está instalado. Instálalo desde la página oficial y vuelve a comprobarlo.',
    codexPageOpened:
      'Se abrió la página oficial de Codex. Después de instalarlo, elige Comprobar de nuevo.',
    signedOut:
      'Instalado, pero sin sesión iniciada. Inicia sesión con tu cuenta de {name} en el navegador.',
    connectedAs: 'Sesión iniciada como {account}.',
    connected: 'Sesión iniciada.',
    metered:
      'Sesión iniciada con una clave de API, no con un plan. Cierra sesión y vuelve a entrar con tu cuenta de {name}.',
    error: 'No se pudo leer el estado de la sesión. Vuelve a comprobarlo o reinstálalo.',
    waiting: 'Termina de iniciar sesión en el navegador…',
    signInFailed: 'El inicio de sesión no terminó. Inténtalo de nuevo.',
    signOutFailed: 'No se pudo cerrar sesión. Inténtalo de nuevo.',
    testing: 'Probando…',
    testOk: 'Tu plan respondió.',
    testFailed: 'La prueba falló. Vuelve a iniciar sesión o inténtalo más tarde.',
    install: 'Instalar',
    signIn: 'Iniciar sesión',
    signOut: 'Cerrar sesión',
    test: 'Probar',
    cancel: 'Cancelar',
    openBrowser: 'Abrir la página de inicio de sesión',
    checkAgain: 'Comprobar de nuevo',
    googlePlan: 'Plan de Google AI',
    missingAntigravity:
      'Google Antigravity no está instalado o está desactualizado. Instálalo desde la página oficial y vuelve a comprobarlo.',
    antigravityPageOpened:
      'Se abrió la página oficial de Google Antigravity. Después de instalarlo, elige Comprobar de nuevo.',
    meteredGoogle:
      'Esta cuenta de Google no tiene un plan de Google AI. Cierra sesión y vuelve a entrar con una cuenta que lo tenga.',
    antigravityHint:
      'Usa Google Antigravity (agy) instalado en este equipo. Inicias sesión con Google; el uso cuenta para tu plan de Google AI. Solo turnos de chat.',
    agyPath: 'Ruta de la CLI de Antigravity',
    agyPathHint:
      'Déjalo vacío para encontrar agy automáticamente. Indica una ruta absoluta solo si está instalado en otro lugar.',
    agyPathPlaceholder: 'Buscar automáticamente',
    paneTestHint: 'Usa Probar en la tarjeta del plan de Google AI de arriba.',
  },
  th: {
    checking: 'กำลังตรวจสอบ…',
    missingCodex: 'ยังไม่ได้ติดตั้ง Codex ติดตั้งจากหน้าทางการ แล้วตรวจสอบอีกครั้ง',
    codexPageOpened: 'เปิดหน้าทางการของ Codex แล้ว หลังติดตั้งเสร็จ ให้เลือกตรวจสอบอีกครั้ง',
    signedOut: 'ติดตั้งแล้วแต่ยังไม่ได้ลงชื่อเข้าใช้ ลงชื่อเข้าใช้ด้วยบัญชี {name} ในเบราว์เซอร์',
    connectedAs: 'ลงชื่อเข้าใช้เป็น {account}',
    connected: 'ลงชื่อเข้าใช้แล้ว',
    metered: 'ลงชื่อเข้าใช้ด้วยคีย์ API ไม่ใช่แผน ออกจากระบบ แล้วลงชื่อเข้าใช้ด้วยบัญชี {name}',
    error: 'อ่านสถานะการลงชื่อเข้าใช้ไม่ได้ ตรวจสอบอีกครั้งหรือติดตั้งใหม่',
    waiting: 'ลงชื่อเข้าใช้ให้เสร็จในเบราว์เซอร์…',
    signInFailed: 'การลงชื่อเข้าใช้ไม่เสร็จสมบูรณ์ ลองอีกครั้ง',
    signOutFailed: 'ออกจากระบบไม่ได้ ลองอีกครั้ง',
    testing: 'กำลังทดสอบ…',
    testOk: 'แผนของคุณตอบกลับแล้ว',
    testFailed: 'การทดสอบล้มเหลว ลงชื่อเข้าใช้ใหม่หรือลองภายหลัง',
    install: 'ติดตั้ง',
    signIn: 'ลงชื่อเข้าใช้',
    signOut: 'ออกจากระบบ',
    test: 'ทดสอบ',
    cancel: 'ยกเลิก',
    openBrowser: 'เปิดหน้าลงชื่อเข้าใช้',
    checkAgain: 'ตรวจสอบอีกครั้ง',
    googlePlan: 'แผน Google AI',
    missingAntigravity:
      'ยังไม่ได้ติดตั้ง Google Antigravity หรือเวอร์ชันเก่าเกินไป ติดตั้งจากหน้าทางการ แล้วตรวจสอบอีกครั้ง',
    antigravityPageOpened:
      'เปิดหน้าทางการของ Google Antigravity แล้ว หลังติดตั้งเสร็จ ให้เลือกตรวจสอบอีกครั้ง',
    meteredGoogle:
      'บัญชี Google นี้ไม่ได้อยู่ในแผน Google AI ออกจากระบบ แล้วลงชื่อเข้าใช้ด้วยบัญชีที่มีแผนนี้',
    antigravityHint:
      'ใช้ Google Antigravity (agy) ที่ติดตั้งในคอมพิวเตอร์เครื่องนี้ คุณลงชื่อเข้าใช้ด้วย Google และการใช้งานจะนับรวมในแผน Google AI ของคุณ รองรับเฉพาะการแชต',
    agyPath: 'เส้นทาง Antigravity CLI',
    agyPathHint:
      'เว้นว่างไว้เพื่อให้ค้นหา agy อัตโนมัติ ระบุเส้นทางแบบสัมบูรณ์เฉพาะเมื่อติดตั้งไว้ที่อื่น',
    agyPathPlaceholder: 'ค้นหาอัตโนมัติ',
    paneTestHint: 'ใช้ปุ่มทดสอบที่การ์ดแผน Google AI ด้านบน',
  },
  id: {
    checking: 'Memeriksa…',
    missingCodex: 'Codex belum terpasang. Pasang dari halaman resmi, lalu periksa lagi.',
    codexPageOpened: 'Halaman resmi Codex sudah terbuka. Setelah memasang, pilih Periksa lagi.',
    signedOut: 'Sudah terpasang, belum masuk. Masuk dengan akun {name} Anda di browser.',
    connectedAs: 'Masuk sebagai {account}.',
    connected: 'Sudah masuk.',
    metered: 'Masuk dengan kunci API, bukan paket. Keluar, lalu masuk dengan akun {name} Anda.',
    error: 'Status masuk tidak dapat dibaca. Periksa lagi, atau pasang ulang.',
    waiting: 'Selesaikan proses masuk di browser…',
    signInFailed: 'Proses masuk tidak selesai. Coba lagi.',
    signOutFailed: 'Tidak dapat keluar. Coba lagi.',
    testing: 'Menguji…',
    testOk: 'Paket Anda menjawab.',
    testFailed: 'Pengujian gagal. Masuk lagi, atau coba nanti.',
    install: 'Pasang',
    signIn: 'Masuk',
    signOut: 'Keluar',
    test: 'Uji',
    cancel: 'Batal',
    openBrowser: 'Buka halaman masuk',
    checkAgain: 'Periksa lagi',
    googlePlan: 'Paket Google AI',
    missingAntigravity:
      'Google Antigravity belum terpasang atau sudah usang. Pasang dari halaman resmi, lalu periksa lagi.',
    antigravityPageOpened:
      'Halaman resmi Google Antigravity sudah terbuka. Setelah memasang, pilih Periksa lagi.',
    meteredGoogle:
      'Akun Google ini tidak memiliki paket Google AI. Keluar, lalu masuk dengan akun yang memilikinya.',
    antigravityHint:
      'Menggunakan Google Antigravity (agy) yang terpasang di komputer ini. Anda masuk dengan Google; pemakaian dihitung ke paket Google AI Anda. Hanya giliran obrolan.',
    agyPath: 'Jalur Antigravity CLI',
    agyPathHint:
      'Biarkan kosong agar agy ditemukan otomatis. Isi jalur absolut hanya jika agy dipasang di tempat lain.',
    agyPathPlaceholder: 'Temukan otomatis',
    paneTestHint: 'Gunakan Uji pada kartu paket Google AI di atas.',
  },
  ru: {
    checking: 'Проверка…',
    missingCodex:
      'Codex не установлен. Установите его с официальной страницы, затем проверьте снова.',
    codexPageOpened:
      'Официальная страница Codex открыта. После установки нажмите «Проверить снова».',
    signedOut: 'Установлено, но вход не выполнен. Войдите в браузере с аккаунтом {name}.',
    connectedAs: 'Вход выполнен: {account}.',
    connected: 'Вход выполнен.',
    metered: 'Вход выполнен с ключом API, а не с планом. Выйдите и войдите с аккаунтом {name}.',
    error: 'Не удалось прочитать состояние входа. Проверьте снова или переустановите.',
    waiting: 'Завершите вход в браузере…',
    signInFailed: 'Вход не завершился. Попробуйте снова.',
    signOutFailed: 'Не удалось выйти. Попробуйте снова.',
    testing: 'Проверка связи…',
    testOk: 'Ваш план ответил.',
    testFailed: 'Проверка не удалась. Войдите снова или попробуйте позже.',
    install: 'Установить',
    signIn: 'Войти',
    signOut: 'Выйти',
    test: 'Проверить',
    cancel: 'Отмена',
    openBrowser: 'Открыть страницу входа',
    checkAgain: 'Проверить снова',
    googlePlan: 'План Google AI',
    missingAntigravity:
      'Google Antigravity не установлен или устарел. Установите его с официальной страницы, затем проверьте снова.',
    antigravityPageOpened:
      'Официальная страница Google Antigravity открыта. После установки нажмите «Проверить снова».',
    meteredGoogle:
      'Этот аккаунт Google не подключён к плану Google AI. Выйдите и войдите с аккаунтом, у которого он есть.',
    antigravityHint:
      'Использует Google Antigravity (agy), установленный на этом компьютере. Вы входите через Google; расход засчитывается в ваш план Google AI. Только ходы чата.',
    agyPath: 'Путь к Antigravity CLI',
    agyPathHint:
      'Оставьте пустым, чтобы найти agy автоматически. Укажите абсолютный путь, только если он установлен в другом месте.',
    agyPathPlaceholder: 'Найти автоматически',
    paneTestHint: 'Нажмите «Проверить» на карточке плана Google AI выше.',
  },
  ar: {
    checking: 'جارٍ التحقق…',
    missingCodex: 'Codex غير مثبّت. ثبّته من الصفحة الرسمية، ثم تحقّق مرة أخرى.',
    codexPageOpened: 'تم فتح صفحة Codex الرسمية. بعد التثبيت، اختر «تحقّق مرة أخرى».',
    signedOut: 'مثبّت، لكن لم يتم تسجيل الدخول. سجّل الدخول بحساب {name} في المتصفح.',
    connectedAs: 'تم تسجيل الدخول باسم {account}.',
    connected: 'تم تسجيل الدخول.',
    metered: 'تم تسجيل الدخول بمفتاح API وليس بخطة. سجّل الخروج، ثم سجّل الدخول بحساب {name}.',
    error: 'تعذّرت قراءة حالة تسجيل الدخول. تحقّق مرة أخرى أو أعد التثبيت.',
    waiting: 'أكمل تسجيل الدخول في المتصفح…',
    signInFailed: 'لم يكتمل تسجيل الدخول. حاول مرة أخرى.',
    signOutFailed: 'تعذّر تسجيل الخروج. حاول مرة أخرى.',
    testing: 'جارٍ الاختبار…',
    testOk: 'استجابت خطتك.',
    testFailed: 'فشل الاختبار. سجّل الدخول مرة أخرى أو حاول لاحقًا.',
    install: 'تثبيت',
    signIn: 'تسجيل الدخول',
    signOut: 'تسجيل الخروج',
    test: 'اختبار',
    cancel: 'إلغاء',
    openBrowser: 'فتح صفحة تسجيل الدخول',
    checkAgain: 'تحقّق مرة أخرى',
    googlePlan: 'خطة Google AI',
    missingAntigravity:
      'Google Antigravity غير مثبّت أو قديم. ثبّته من الصفحة الرسمية، ثم تحقّق مرة أخرى.',
    antigravityPageOpened:
      'تم فتح صفحة Google Antigravity الرسمية. بعد التثبيت، اختر «تحقّق مرة أخرى».',
    meteredGoogle:
      'حساب Google هذا ليس على خطة Google AI. سجّل الخروج، ثم سجّل الدخول بحساب لديه خطة.',
    antigravityHint:
      'يستخدم Google Antigravity (agy) المثبّت على هذا الكمبيوتر. تسجّل الدخول عبر Google، ويُحتسب الاستخدام ضمن خطة Google AI الخاصة بك. جولات الدردشة فقط.',
    agyPath: 'مسار Antigravity CLI',
    agyPathHint:
      'اتركه فارغًا ليتم العثور على agy تلقائيًا. حدّد مسارًا مطلقًا فقط إذا كان مثبّتًا في مكان آخر.',
    agyPathPlaceholder: 'العثور تلقائيًا',
    paneTestHint: 'استخدم «اختبار» في بطاقة خطة Google AI أعلاه.',
  },
  pt: {
    checking: 'Verificando…',
    missingCodex:
      'O Codex não está instalado. Instale-o pela página oficial e verifique novamente.',
    codexPageOpened:
      'A página oficial do Codex foi aberta. Depois de instalar, escolha Verificar novamente.',
    signedOut: 'Instalado, mas sem login. Entre com sua conta {name} no navegador.',
    connectedAs: 'Conectado como {account}.',
    connected: 'Conectado.',
    metered: 'Conectado com uma chave de API, não com um plano. Saia e entre com sua conta {name}.',
    error: 'Não foi possível ler o estado do login. Verifique novamente ou reinstale.',
    waiting: 'Conclua o login no navegador…',
    signInFailed: 'O login não foi concluído. Tente novamente.',
    signOutFailed: 'Não foi possível sair. Tente novamente.',
    testing: 'Testando…',
    testOk: 'Seu plano respondeu.',
    testFailed: 'O teste falhou. Entre novamente ou tente mais tarde.',
    install: 'Instalar',
    signIn: 'Entrar',
    signOut: 'Sair',
    test: 'Testar',
    cancel: 'Cancelar',
    openBrowser: 'Abrir página de login',
    checkAgain: 'Verificar novamente',
    googlePlan: 'Plano do Google AI',
    missingAntigravity:
      'O Google Antigravity não está instalado ou está desatualizado. Instale-o pela página oficial e verifique novamente.',
    antigravityPageOpened:
      'A página oficial do Google Antigravity foi aberta. Depois de instalar, escolha Verificar novamente.',
    meteredGoogle:
      'Esta conta do Google não tem um plano do Google AI. Saia e entre com uma conta que tenha um.',
    antigravityHint:
      'Usa o Google Antigravity (agy) instalado neste computador. Você entra com o Google; o uso conta no seu plano do Google AI. Somente turnos de chat.',
    agyPath: 'Caminho da CLI do Antigravity',
    agyPathHint:
      'Deixe vazio para encontrar o agy automaticamente. Defina um caminho absoluto só se ele estiver instalado em outro lugar.',
    agyPathPlaceholder: 'Encontrar automaticamente',
    paneTestHint: 'Use Testar no cartão do plano do Google AI acima.',
  },
  it: {
    checking: 'Verifica in corso…',
    missingCodex:
      'Codex non è installato. Installalo dalla pagina ufficiale, poi controlla di nuovo.',
    codexPageOpened:
      'La pagina ufficiale di Codex è aperta. Dopo l’installazione, scegli Controlla di nuovo.',
    signedOut:
      'Installato, ma non hai effettuato l’accesso. Accedi con il tuo account {name} nel browser.',
    connectedAs: 'Accesso effettuato come {account}.',
    connected: 'Accesso effettuato.',
    metered:
      'Accesso con una chiave API, non con un piano. Esci, poi accedi con il tuo account {name}.',
    error: 'Impossibile leggere lo stato di accesso. Controlla di nuovo o reinstalla.',
    waiting: 'Completa l’accesso nel browser…',
    signInFailed: 'L’accesso non è stato completato. Riprova.',
    signOutFailed: 'Impossibile uscire. Riprova.',
    testing: 'Test in corso…',
    testOk: 'Il tuo piano ha risposto.',
    testFailed: 'Il test non è riuscito. Accedi di nuovo o riprova più tardi.',
    install: 'Installa',
    signIn: 'Accedi',
    signOut: 'Esci',
    test: 'Prova',
    cancel: 'Annulla',
    openBrowser: 'Apri la pagina di accesso',
    checkAgain: 'Controlla di nuovo',
    googlePlan: 'Piano Google AI',
    missingAntigravity:
      'Google Antigravity non è installato o non è aggiornato. Installalo dalla pagina ufficiale, poi controlla di nuovo.',
    antigravityPageOpened:
      'La pagina ufficiale di Google Antigravity è aperta. Dopo l’installazione, scegli Controlla di nuovo.',
    meteredGoogle:
      'Questo account Google non ha un piano Google AI. Esci, poi accedi con un account che ne abbia uno.',
    antigravityHint:
      'Usa Google Antigravity (agy) installato su questo computer. Accedi con Google; l’utilizzo viene conteggiato nel tuo piano Google AI. Solo turni di chat.',
    agyPath: 'Percorso della CLI di Antigravity',
    agyPathHint:
      'Lascia vuoto per trovare agy automaticamente. Imposta un percorso assoluto solo se è installato altrove.',
    agyPathPlaceholder: 'Trova automaticamente',
    paneTestHint: 'Usa Prova nella scheda del piano Google AI qui sopra.',
  },
  pl: {
    checking: 'Sprawdzanie…',
    missingCodex:
      'Codex nie jest zainstalowany. Zainstaluj go z oficjalnej strony, a potem sprawdź ponownie.',
    codexPageOpened: 'Otwarto oficjalną stronę Codex. Po instalacji wybierz Sprawdź ponownie.',
    signedOut: 'Zainstalowano, ale nie zalogowano. Zaloguj się kontem {name} w przeglądarce.',
    connectedAs: 'Zalogowano jako {account}.',
    connected: 'Zalogowano.',
    metered: 'Zalogowano kluczem API, a nie planem. Wyloguj się, a potem zaloguj kontem {name}.',
    error: 'Nie udało się odczytać stanu logowania. Sprawdź ponownie lub zainstaluj od nowa.',
    waiting: 'Dokończ logowanie w przeglądarce…',
    signInFailed: 'Logowanie nie zostało ukończone. Spróbuj ponownie.',
    signOutFailed: 'Nie udało się wylogować. Spróbuj ponownie.',
    testing: 'Testowanie…',
    testOk: 'Twój plan odpowiedział.',
    testFailed: 'Test się nie powiódł. Zaloguj się ponownie lub spróbuj później.',
    install: 'Zainstaluj',
    signIn: 'Zaloguj się',
    signOut: 'Wyloguj się',
    test: 'Testuj',
    cancel: 'Anuluj',
    openBrowser: 'Otwórz stronę logowania',
    checkAgain: 'Sprawdź ponownie',
    googlePlan: 'Plan Google AI',
    missingAntigravity:
      'Google Antigravity nie jest zainstalowany lub jest nieaktualny. Zainstaluj go z oficjalnej strony, a potem sprawdź ponownie.',
    antigravityPageOpened:
      'Otwarto oficjalną stronę Google Antigravity. Po instalacji wybierz Sprawdź ponownie.',
    meteredGoogle:
      'To konto Google nie ma planu Google AI. Wyloguj się, a potem zaloguj kontem, które go ma.',
    antigravityHint:
      'Korzysta z Google Antigravity (agy) zainstalowanego na tym komputerze. Logujesz się przez Google, a zużycie wlicza się do Twojego planu Google AI. Tylko tury czatu.',
    agyPath: 'Ścieżka Antigravity CLI',
    agyPathHint:
      'Pozostaw puste, aby agy został znaleziony automatycznie. Podaj ścieżkę bezwzględną tylko wtedy, gdy jest zainstalowany gdzie indziej.',
    agyPathPlaceholder: 'Znajdź automatycznie',
    paneTestHint: 'Użyj Testuj na karcie planu Google AI powyżej.',
  },
  cs: {
    checking: 'Probíhá kontrola…',
    missingCodex:
      'Codex není nainstalovaný. Nainstalujte ho z oficiální stránky a pak zkontrolujte znovu.',
    codexPageOpened:
      'Oficiální stránka Codexu je otevřená. Po instalaci zvolte Zkontrolovat znovu.',
    signedOut: 'Nainstalováno, ale nepřihlášeno. Přihlaste se v prohlížeči účtem {name}.',
    connectedAs: 'Přihlášeno jako {account}.',
    connected: 'Přihlášeno.',
    metered: 'Přihlášeno klíčem API, ne plánem. Odhlaste se a pak se přihlaste účtem {name}.',
    error: 'Stav přihlášení nelze přečíst. Zkontrolujte znovu nebo přeinstalujte.',
    waiting: 'Dokončete přihlášení v prohlížeči…',
    signInFailed: 'Přihlášení nebylo dokončeno. Zkuste to znovu.',
    signOutFailed: 'Odhlášení se nezdařilo. Zkuste to znovu.',
    testing: 'Probíhá test…',
    testOk: 'Váš plán odpověděl.',
    testFailed: 'Test selhal. Přihlaste se znovu nebo to zkuste později.',
    install: 'Nainstalovat',
    signIn: 'Přihlásit se',
    signOut: 'Odhlásit se',
    test: 'Otestovat',
    cancel: 'Zrušit',
    openBrowser: 'Otevřít přihlašovací stránku',
    checkAgain: 'Zkontrolovat znovu',
    googlePlan: 'Plán Google AI',
    missingAntigravity:
      'Google Antigravity není nainstalovaný nebo je zastaralý. Nainstalujte ho z oficiální stránky a pak zkontrolujte znovu.',
    antigravityPageOpened:
      'Oficiální stránka Google Antigravity je otevřená. Po instalaci zvolte Zkontrolovat znovu.',
    meteredGoogle:
      'Tento účet Google nemá plán Google AI. Odhlaste se a pak se přihlaste účtem, který ho má.',
    antigravityHint:
      'Používá Google Antigravity (agy) nainstalovaný v tomto počítači. Přihlašujete se přes Google a využití se započítává do vašeho plánu Google AI. Pouze chatové tahy.',
    agyPath: 'Cesta k Antigravity CLI',
    agyPathHint:
      'Nechte prázdné, aby se agy našel automaticky. Absolutní cestu zadejte, jen když je nainstalovaný jinde.',
    agyPathPlaceholder: 'Najít automaticky',
    paneTestHint: 'Použijte Otestovat na kartě plánu Google AI výše.',
  },
  nl: {
    checking: 'Controleren…',
    missingCodex:
      'Codex is niet geïnstalleerd. Installeer het via de officiële pagina en controleer daarna opnieuw.',
    codexPageOpened:
      'De officiële Codex-pagina is geopend. Kies na het installeren Opnieuw controleren.',
    signedOut: 'Geïnstalleerd, niet ingelogd. Log in de browser in met je {name}-account.',
    connectedAs: 'Ingelogd als {account}.',
    connected: 'Ingelogd.',
    metered:
      'Ingelogd met een API-sleutel, niet met een abonnement. Log uit en log daarna in met je {name}-account.',
    error: 'De inlogstatus kon niet worden gelezen. Controleer opnieuw of installeer opnieuw.',
    waiting: 'Rond het inloggen af in je browser…',
    signInFailed: 'Inloggen is niet voltooid. Probeer het opnieuw.',
    signOutFailed: 'Uitloggen is mislukt. Probeer het opnieuw.',
    testing: 'Testen…',
    testOk: 'Je abonnement heeft geantwoord.',
    testFailed: 'De test is mislukt. Log opnieuw in of probeer het later.',
    install: 'Installeren',
    signIn: 'Inloggen',
    signOut: 'Uitloggen',
    test: 'Testen',
    cancel: 'Annuleren',
    openBrowser: 'Inlogpagina openen',
    checkAgain: 'Opnieuw controleren',
    googlePlan: 'Google AI-abonnement',
    missingAntigravity:
      'Google Antigravity is niet geïnstalleerd of verouderd. Installeer het via de officiële pagina en controleer daarna opnieuw.',
    antigravityPageOpened:
      'De officiële Google Antigravity-pagina is geopend. Kies na het installeren Opnieuw controleren.',
    meteredGoogle:
      'Dit Google-account heeft geen Google AI-abonnement. Log uit en log daarna in met een account dat er wel een heeft.',
    antigravityHint:
      'Gebruikt Google Antigravity (agy) dat op deze computer is geïnstalleerd. Je logt in met Google; het gebruik telt mee voor je Google AI-abonnement. Alleen chatbeurten.',
    agyPath: 'Pad naar Antigravity CLI',
    agyPathHint:
      'Laat leeg om agy automatisch te vinden. Stel alleen een absoluut pad in als het ergens anders is geïnstalleerd.',
    agyPathPlaceholder: 'Automatisch zoeken',
    paneTestHint: 'Gebruik Testen op de kaart Google AI-abonnement hierboven.',
  },
  ms: {
    checking: 'Menyemak…',
    missingCodex: 'Codex belum dipasang. Pasangkannya dari halaman rasmi, kemudian semak semula.',
    codexPageOpened: 'Halaman rasmi Codex telah dibuka. Selepas memasang, pilih Semak semula.',
    signedOut: 'Sudah dipasang, belum log masuk. Log masuk dengan akaun {name} anda dalam pelayar.',
    connectedAs: 'Log masuk sebagai {account}.',
    connected: 'Sudah log masuk.',
    metered:
      'Log masuk dengan kunci API, bukan pelan. Log keluar, kemudian log masuk dengan akaun {name} anda.',
    error: 'Status log masuk tidak dapat dibaca. Semak semula, atau pasang semula.',
    waiting: 'Selesaikan log masuk dalam pelayar anda…',
    signInFailed: 'Log masuk tidak selesai. Cuba lagi.',
    signOutFailed: 'Tidak dapat log keluar. Cuba lagi.',
    testing: 'Menguji…',
    testOk: 'Pelan anda telah menjawab.',
    testFailed: 'Ujian gagal. Log masuk semula, atau cuba kemudian.',
    install: 'Pasang',
    signIn: 'Log masuk',
    signOut: 'Log keluar',
    test: 'Uji',
    cancel: 'Batal',
    openBrowser: 'Buka halaman log masuk',
    checkAgain: 'Semak semula',
    googlePlan: 'Pelan Google AI',
    missingAntigravity:
      'Google Antigravity belum dipasang atau sudah lapuk. Pasangkannya dari halaman rasmi, kemudian semak semula.',
    antigravityPageOpened:
      'Halaman rasmi Google Antigravity telah dibuka. Selepas memasang, pilih Semak semula.',
    meteredGoogle:
      'Akaun Google ini tiada pelan Google AI. Log keluar, kemudian log masuk dengan akaun yang mempunyainya.',
    antigravityHint:
      'Menggunakan Google Antigravity (agy) yang dipasang pada komputer ini. Anda log masuk dengan Google; penggunaan dikira dalam pelan Google AI anda. Giliran sembang sahaja.',
    agyPath: 'Laluan Antigravity CLI',
    agyPathHint:
      'Biarkan kosong untuk mencari agy secara automatik. Tetapkan laluan mutlak hanya jika ia dipasang di tempat lain.',
    agyPathPlaceholder: 'Cari secara automatik',
    paneTestHint: 'Gunakan Uji pada kad pelan Google AI di atas.',
  },
  he: {
    checking: 'בודקים…',
    missingCodex: 'Codex לא מותקן. התקינו אותו מהדף הרשמי ובדקו שוב.',
    codexPageOpened: 'הדף הרשמי של Codex נפתח. אחרי ההתקנה בחרו "בדיקה חוזרת".',
    signedOut: 'מותקן אך לא מחובר. התחברו בדפדפן עם חשבון {name} שלכם.',
    connectedAs: 'מחובר בתור {account}.',
    connected: 'מחובר.',
    metered: 'מחובר עם מפתח API ולא עם תוכנית. התנתקו והתחברו עם חשבון {name} שלכם.',
    error: 'לא ניתן לקרוא את מצב ההתחברות. בדקו שוב או התקינו מחדש.',
    waiting: 'השלימו את ההתחברות בדפדפן…',
    signInFailed: 'ההתחברות לא הושלמה. נסו שוב.',
    signOutFailed: 'לא ניתן להתנתק. נסו שוב.',
    testing: 'בודקים חיבור…',
    testOk: 'התוכנית שלכם ענתה.',
    testFailed: 'הבדיקה נכשלה. התחברו שוב או נסו מאוחר יותר.',
    install: 'התקנה',
    signIn: 'התחברות',
    signOut: 'התנתקות',
    test: 'בדיקה',
    cancel: 'ביטול',
    openBrowser: 'פתיחת דף ההתחברות',
    checkAgain: 'בדיקה חוזרת',
    googlePlan: 'תוכנית Google AI',
    missingAntigravity:
      'Google Antigravity לא מותקן או שהגרסה שלו מיושנת. התקינו אותו מהדף הרשמי ובדקו שוב.',
    antigravityPageOpened: 'הדף הרשמי של Google Antigravity נפתח. אחרי ההתקנה בחרו "בדיקה חוזרת".',
    meteredGoogle:
      'חשבון Google זה אינו בתוכנית Google AI. התנתקו והתחברו עם חשבון שיש לו תוכנית כזו.',
    antigravityHint:
      'משתמש ב-Google Antigravity (‏agy) שמותקן במחשב זה. מתחברים עם Google, והשימוש נספר במסגרת תוכנית Google AI שלכם. תורות צ׳אט בלבד.',
    agyPath: 'נתיב Antigravity CLI',
    agyPathHint:
      'השאירו ריק כדי למצוא את agy אוטומטית. הגדירו נתיב מוחלט רק אם הוא מותקן במקום אחר.',
    agyPathPlaceholder: 'חיפוש אוטומטי',
    paneTestHint: 'השתמשו ב"בדיקה" בכרטיס תוכנית Google AI שלמעלה.',
  },
  hi: {
    checking: 'जाँच हो रही है…',
    missingCodex: 'Codex इंस्टॉल नहीं है। इसे आधिकारिक पेज से इंस्टॉल करें, फिर दोबारा जाँचें।',
    codexPageOpened: 'Codex का आधिकारिक पेज खुल गया है। इंस्टॉल करने के बाद "फिर से जाँचें" चुनें।',
    signedOut: 'इंस्टॉल है, पर साइन इन नहीं है। ब्राउज़र में अपने {name} खाते से साइन इन करें।',
    connectedAs: '{account} के रूप में साइन इन है।',
    connected: 'साइन इन है।',
    metered:
      'प्लान की जगह API कुंजी से साइन इन है। साइन आउट करें, फिर अपने {name} खाते से साइन इन करें।',
    error: 'साइन-इन की स्थिति पढ़ी नहीं जा सकी। फिर से जाँचें या दोबारा इंस्टॉल करें।',
    waiting: 'ब्राउज़र में साइन इन पूरा करें…',
    signInFailed: 'साइन इन पूरा नहीं हुआ। फिर से कोशिश करें।',
    signOutFailed: 'साइन आउट नहीं हो सका। फिर से कोशिश करें।',
    testing: 'जाँच हो रही है…',
    testOk: 'आपके प्लान ने जवाब दिया।',
    testFailed: 'जाँच विफल रही। फिर से साइन इन करें या बाद में कोशिश करें।',
    install: 'इंस्टॉल करें',
    signIn: 'साइन इन करें',
    signOut: 'साइन आउट करें',
    test: 'जाँचें',
    cancel: 'रद्द करें',
    openBrowser: 'साइन-इन पेज खोलें',
    checkAgain: 'फिर से जाँचें',
    googlePlan: 'Google AI प्लान',
    missingAntigravity:
      'Google Antigravity इंस्टॉल नहीं है या पुराना है। इसे आधिकारिक पेज से इंस्टॉल करें, फिर दोबारा जाँचें।',
    antigravityPageOpened:
      'Google Antigravity का आधिकारिक पेज खुल गया है। इंस्टॉल करने के बाद "फिर से जाँचें" चुनें।',
    meteredGoogle:
      'यह Google खाता Google AI प्लान पर नहीं है। साइन आउट करें, फिर ऐसे खाते से साइन इन करें जिसमें प्लान हो।',
    antigravityHint:
      'इस कंप्यूटर पर इंस्टॉल किए गए Google Antigravity (agy) का उपयोग करता है। आप Google से साइन इन करते हैं; उपयोग आपके Google AI प्लान में गिना जाता है। केवल चैट टर्न।',
    agyPath: 'Antigravity CLI का पाथ',
    agyPathHint:
      'agy अपने आप खोजने के लिए खाली छोड़ें। पूर्ण पाथ तभी दें जब यह कहीं और इंस्टॉल हो।',
    agyPathPlaceholder: 'अपने आप खोजें',
    paneTestHint: 'ऊपर Google AI प्लान कार्ड में "जाँचें" का उपयोग करें।',
  },
  vi: {
    checking: 'Đang kiểm tra…',
    missingCodex: 'Chưa cài Codex. Hãy cài từ trang chính thức rồi kiểm tra lại.',
    codexPageOpened: 'Đã mở trang chính thức của Codex. Sau khi cài, chọn Kiểm tra lại.',
    signedOut:
      'Đã cài nhưng chưa đăng nhập. Hãy đăng nhập bằng tài khoản {name} trong trình duyệt.',
    connectedAs: 'Đã đăng nhập bằng {account}.',
    connected: 'Đã đăng nhập.',
    metered:
      'Đang đăng nhập bằng khóa API, không phải gói. Hãy đăng xuất rồi đăng nhập bằng tài khoản {name}.',
    error: 'Không đọc được trạng thái đăng nhập. Hãy kiểm tra lại hoặc cài lại.',
    waiting: 'Hãy hoàn tất đăng nhập trong trình duyệt…',
    signInFailed: 'Chưa đăng nhập xong. Hãy thử lại.',
    signOutFailed: 'Không thể đăng xuất. Hãy thử lại.',
    testing: 'Đang thử…',
    testOk: 'Gói của bạn đã trả lời.',
    testFailed: 'Thử không thành công. Hãy đăng nhập lại hoặc thử sau.',
    install: 'Cài đặt',
    signIn: 'Đăng nhập',
    signOut: 'Đăng xuất',
    test: 'Thử',
    cancel: 'Hủy',
    openBrowser: 'Mở trang đăng nhập',
    checkAgain: 'Kiểm tra lại',
    googlePlan: 'Gói Google AI',
    missingAntigravity:
      'Google Antigravity chưa được cài hoặc đã cũ. Hãy cài từ trang chính thức rồi kiểm tra lại.',
    antigravityPageOpened:
      'Đã mở trang chính thức của Google Antigravity. Sau khi cài, chọn Kiểm tra lại.',
    meteredGoogle:
      'Tài khoản Google này không có gói Google AI. Hãy đăng xuất rồi đăng nhập bằng tài khoản có gói.',
    antigravityHint:
      'Dùng Google Antigravity (agy) đã cài trên máy tính này. Bạn đăng nhập bằng Google; mức sử dụng được tính vào gói Google AI của bạn. Chỉ hỗ trợ lượt trò chuyện.',
    agyPath: 'Đường dẫn Antigravity CLI',
    agyPathHint:
      'Để trống để tự động tìm agy. Chỉ đặt đường dẫn tuyệt đối nếu agy được cài ở nơi khác.',
    agyPathPlaceholder: 'Tự động tìm',
    paneTestHint: 'Hãy dùng Thử nghiệm trên thẻ gói Google AI ở trên.',
  },
  tr: {
    checking: 'Denetleniyor…',
    missingCodex: 'Codex yüklü değil. Resmî sayfadan yükleyin, sonra yeniden denetleyin.',
    codexPageOpened: 'Codex’in resmî sayfası açıldı. Yükledikten sonra Yeniden denetle’yi seçin.',
    signedOut: 'Yüklü, ancak oturum açılmadı. Tarayıcıda {name} hesabınızla oturum açın.',
    connectedAs: '{account} olarak oturum açıldı.',
    connected: 'Oturum açıldı.',
    metered:
      'Plan yerine bir API anahtarıyla oturum açılmış. Oturumu kapatın, sonra {name} hesabınızla oturum açın.',
    error: 'Oturum durumu okunamadı. Yeniden denetleyin veya yeniden yükleyin.',
    waiting: 'Oturum açmayı tarayıcıda tamamlayın…',
    signInFailed: 'Oturum açma tamamlanmadı. Yeniden deneyin.',
    signOutFailed: 'Oturum kapatılamadı. Yeniden deneyin.',
    testing: 'Test ediliyor…',
    testOk: 'Planınız yanıt verdi.',
    testFailed: 'Test başarısız oldu. Yeniden oturum açın veya daha sonra deneyin.',
    install: 'Yükle',
    signIn: 'Oturum aç',
    signOut: 'Oturumu kapat',
    test: 'Test et',
    cancel: 'İptal',
    openBrowser: 'Oturum açma sayfasını aç',
    checkAgain: 'Yeniden denetle',
    googlePlan: 'Google AI planı',
    missingAntigravity:
      'Google Antigravity yüklü değil veya güncel değil. Resmî sayfadan yükleyin, sonra yeniden denetleyin.',
    antigravityPageOpened:
      'Google Antigravity’nin resmî sayfası açıldı. Yükledikten sonra Yeniden denetle’yi seçin.',
    meteredGoogle:
      'Bu Google hesabında Google AI planı yok. Oturumu kapatın, sonra planı olan bir hesapla oturum açın.',
    antigravityHint:
      'Bu bilgisayara yüklü Google Antigravity’yi (agy) kullanır. Google ile oturum açarsınız; kullanım Google AI planınıza sayılır. Yalnızca sohbet turları.',
    agyPath: 'Antigravity CLI yolu',
    agyPathHint:
      'agy’yi otomatik bulmak için boş bırakın. Mutlak yolu yalnızca başka bir yere yüklendiyse girin.',
    agyPathPlaceholder: 'Otomatik bul',
    paneTestHint: 'Yukarıdaki Google AI planı kartında Test et’i kullanın.',
  },
  hu: {
    checking: 'Ellenőrzés…',
    missingCodex: 'A Codex nincs telepítve. Telepítsd a hivatalos oldalról, majd ellenőrizd újra.',
    codexPageOpened:
      'Megnyílt a Codex hivatalos oldala. Telepítés után válaszd az Újraellenőrzés lehetőséget.',
    signedOut:
      'Telepítve, de nem vagy bejelentkezve. Jelentkezz be a böngészőben a(z) {name}-fiókoddal.',
    connectedAs: 'Bejelentkezve: {account}.',
    connected: 'Bejelentkezve.',
    metered:
      'API-kulccsal vagy bejelentkezve, nem előfizetéssel. Jelentkezz ki, majd be a(z) {name}-fiókoddal.',
    error: 'A bejelentkezési állapot nem olvasható. Ellenőrizd újra, vagy telepítsd újra.',
    waiting: 'Fejezd be a bejelentkezést a böngészőben…',
    signInFailed: 'A bejelentkezés nem fejeződött be. Próbáld újra.',
    signOutFailed: 'Nem sikerült kijelentkezni. Próbáld újra.',
    testing: 'Tesztelés…',
    testOk: 'Az előfizetésed válaszolt.',
    testFailed: 'A teszt nem sikerült. Jelentkezz be újra, vagy próbáld később.',
    install: 'Telepítés',
    signIn: 'Bejelentkezés',
    signOut: 'Kijelentkezés',
    test: 'Teszt',
    cancel: 'Mégse',
    openBrowser: 'Bejelentkezési oldal megnyitása',
    checkAgain: 'Újraellenőrzés',
    googlePlan: 'Google AI-előfizetés',
    missingAntigravity:
      'A Google Antigravity nincs telepítve, vagy elavult. Telepítsd a hivatalos oldalról, majd ellenőrizd újra.',
    antigravityPageOpened:
      'Megnyílt a Google Antigravity hivatalos oldala. Telepítés után válaszd az Újraellenőrzés lehetőséget.',
    meteredGoogle:
      'Ez a Google-fiók nem rendelkezik Google AI-előfizetéssel. Jelentkezz ki, majd jelentkezz be egy olyan fiókkal, amelyiknek van.',
    antigravityHint:
      'A számítógépre telepített Google Antigravityt (agy) használja. Google-fiókkal jelentkezel be; a használat a Google AI-előfizetésedbe számít bele. Csak csevegési körök.',
    agyPath: 'Az Antigravity CLI útvonala',
    agyPathHint:
      'Hagyd üresen, hogy az agy automatikusan megkeresse. Abszolút útvonalat csak akkor adj meg, ha máshová van telepítve.',
    agyPathPlaceholder: 'Automatikus keresés',
    paneTestHint: 'Használd a Teszt gombot a fenti Google AI-előfizetés kártyán.',
  },
  'zh-TW': {
    checking: '正在檢查…',
    missingCodex: '尚未安裝 Codex。請從官方頁面安裝，然後再檢查一次。',
    codexPageOpened: '已開啟 Codex 官方頁面。安裝完成後，請選擇「再檢查一次」。',
    signedOut: '已安裝，但尚未登入。請在瀏覽器中用你的 {name} 帳號登入。',
    connectedAs: '已登入：{account}',
    connected: '已登入。',
    metered: '目前是用 API 金鑰登入，而不是方案。請先登出，再用你的 {name} 帳號登入。',
    error: '無法讀取登入狀態。請再檢查一次，或重新安裝。',
    waiting: '請在瀏覽器中完成登入…',
    signInFailed: '登入未完成，請再試一次。',
    signOutFailed: '無法登出，請再試一次。',
    testing: '正在測試…',
    testOk: '你的方案已回覆。',
    testFailed: '測試失敗。請重新登入，或稍後再試。',
    install: '安裝',
    signIn: '登入',
    signOut: '登出',
    test: '測試',
    cancel: '取消',
    openBrowser: '開啟登入頁面',
    checkAgain: '再檢查一次',
    googlePlan: 'Google AI 方案',
    missingAntigravity:
      '尚未安裝 Google Antigravity，或版本過舊。請從官方頁面安裝，然後再檢查一次。',
    antigravityPageOpened: '已開啟 Google Antigravity 官方頁面。安裝完成後，請選擇「再檢查一次」。',
    meteredGoogle: '這個 Google 帳號沒有 Google AI 方案。請先登出，再用有方案的帳號登入。',
    antigravityHint:
      '使用這台電腦上安裝的 Google Antigravity（agy）。你用 Google 帳號登入，用量計入你的 Google AI 方案。僅支援聊天對話。',
    agyPath: 'Antigravity CLI 路徑',
    agyPathHint: '留空即可自動尋找 agy。只有安裝在其他位置時，才需要設定絕對路徑。',
    agyPathPlaceholder: '自動尋找',
    paneTestHint: '請使用上方 Google AI 方案卡片中的「測試」。',
  },
}

/** `{name}` / `{account}` placeholders */
export function withPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}
