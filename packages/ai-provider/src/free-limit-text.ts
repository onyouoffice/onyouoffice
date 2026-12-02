// Localized "free model limit reached" messages, shown in place of the raw
// OpenRouter 429 body (see freeModelLimitOf in ./overload-error). OpenRouter's
// free models allow about 20 requests a minute and a daily request cap that
// rises once the account has bought credits.
import type { Lang } from '../../i18n/src/index'
import type { FreeModelLimit } from './overload-error'

const TEXT: Record<Lang, Record<FreeModelLimit, string>> = {
  zh: {
    minute: '免费模型的每分钟请求数已达上限（约 20 次）。请等待一分钟后重试。',
    day: '今天的免费模型请求次数已用完。请明天再试，或在 OpenRouter 充值以提高每日上限，也可以换用其他模型。',
  },
  en: {
    minute: 'Free models allow about 20 requests a minute. Wait a minute, then try again.',
    day: "Today's free model requests are used up. Try again tomorrow, add OpenRouter credits to raise the daily limit, or pick another model.",
  },
  ja: {
    minute: '無料モデルは 1 分あたり約 20 回までです。1 分ほど待ってからもう一度お試しください。',
    day: '今日の無料モデルの利用回数を使い切りました。明日もう一度試すか、OpenRouter でクレジットを追加して上限を上げるか、別のモデルを選んでください。',
  },
  ko: {
    minute: '무료 모델은 1분에 약 20번까지 쓸 수 있어요. 1분 뒤에 다시 시도해 주세요.',
    day: '오늘 쓸 수 있는 무료 모델 요청을 모두 썼어요. 내일 다시 시도하거나, OpenRouter에서 크레딧을 추가해 하루 한도를 늘리거나, 다른 모델을 골라 주세요.',
  },
  fr: {
    minute:
      'Les modèles gratuits acceptent environ 20 requêtes par minute. Patientez une minute, puis réessayez.',
    day: 'Les requêtes gratuites du jour sont épuisées. Réessayez demain, ajoutez des crédits OpenRouter pour relever la limite quotidienne ou choisissez un autre modèle.',
  },
  de: {
    minute:
      'Kostenlose Modelle erlauben etwa 20 Anfragen pro Minute. Warten Sie eine Minute und versuchen Sie es erneut.',
    day: 'Die kostenlosen Anfragen für heute sind aufgebraucht. Versuchen Sie es morgen wieder, laden Sie OpenRouter-Guthaben auf, um das Tageslimit zu erhöhen, oder wählen Sie ein anderes Modell.',
  },
  es: {
    minute:
      'Los modelos gratuitos permiten unas 20 solicitudes por minuto. Espera un minuto y vuelve a intentarlo.',
    day: 'Se acabaron las solicitudes gratuitas de hoy. Vuelve a intentarlo mañana, añade créditos de OpenRouter para subir el límite diario o elige otro modelo.',
  },
  th: {
    minute: 'โมเดลฟรีใช้ได้ประมาณ 20 คำขอต่อนาที รอสักหนึ่งนาทีแล้วลองอีกครั้ง',
    day: 'คำขอโมเดลฟรีของวันนี้หมดแล้ว ลองใหม่พรุ่งนี้ เติมเครดิต OpenRouter เพื่อเพิ่มขีดจำกัดรายวัน หรือเลือกโมเดลอื่น',
  },
  id: {
    minute:
      'Model gratis mengizinkan sekitar 20 permintaan per menit. Tunggu satu menit, lalu coba lagi.',
    day: 'Permintaan model gratis hari ini sudah habis. Coba lagi besok, tambahkan kredit OpenRouter untuk menaikkan batas harian, atau pilih model lain.',
  },
  ru: {
    minute:
      'Бесплатные модели принимают около 20 запросов в минуту. Подождите минуту и повторите попытку.',
    day: 'Бесплатные запросы на сегодня закончились. Попробуйте завтра, пополните баланс OpenRouter, чтобы поднять дневной лимит, или выберите другую модель.',
  },
  ar: {
    minute: 'تسمح النماذج المجانية بنحو 20 طلبًا في الدقيقة. انتظر دقيقة ثم حاول مرة أخرى.',
    day: 'نفدت طلبات النماذج المجانية لهذا اليوم. حاول غدًا، أو أضف رصيدًا في OpenRouter لرفع الحد اليومي، أو اختر نموذجًا آخر.',
  },
  pt: {
    minute:
      'Os modelos gratuitos permitem cerca de 20 pedidos por minuto. Aguarde um minuto e tente de novo.',
    day: 'Os pedidos gratuitos de hoje acabaram. Tente amanhã, adicione créditos no OpenRouter para aumentar o limite diário ou escolha outro modelo.',
  },
  it: {
    minute:
      'I modelli gratuiti consentono circa 20 richieste al minuto. Attendi un minuto e riprova.',
    day: 'Le richieste gratuite di oggi sono esaurite. Riprova domani, aggiungi crediti OpenRouter per alzare il limite giornaliero o scegli un altro modello.',
  },
  pl: {
    minute:
      'Darmowe modele pozwalają na około 20 zapytań na minutę. Odczekaj minutę i spróbuj ponownie.',
    day: 'Dzisiejszy limit darmowych zapytań się wyczerpał. Spróbuj jutro, doładuj środki w OpenRouter, aby podnieść limit dzienny, albo wybierz inny model.',
  },
  cs: {
    minute:
      'Bezplatné modely umožňují asi 20 požadavků za minutu. Počkejte minutu a zkuste to znovu.',
    day: 'Dnešní bezplatné požadavky jsou vyčerpány. Zkuste to zítra, dobijte kredit OpenRouter pro vyšší denní limit, nebo zvolte jiný model.',
  },
  nl: {
    minute:
      'Gratis modellen staan ongeveer 20 verzoeken per minuut toe. Wacht een minuut en probeer het opnieuw.',
    day: 'De gratis verzoeken van vandaag zijn op. Probeer het morgen opnieuw, voeg OpenRouter-tegoed toe om de daglimiet te verhogen of kies een ander model.',
  },
  ms: {
    minute:
      'Model percuma membenarkan kira-kira 20 permintaan seminit. Tunggu seminit, kemudian cuba lagi.',
    day: 'Permintaan model percuma hari ini sudah habis. Cuba lagi esok, tambah kredit OpenRouter untuk menaikkan had harian, atau pilih model lain.',
  },
  he: {
    minute: 'מודלים חינמיים מאפשרים כ-20 בקשות בדקה. המתינו דקה ונסו שוב.',
    day: 'הבקשות החינמיות להיום נגמרו. נסו שוב מחר, הוסיפו קרדיט ב-OpenRouter כדי להעלות את המגבלה היומית, או בחרו מודל אחר.',
  },
  hi: {
    minute:
      'मुफ़्त मॉडल एक मिनट में लगभग 20 अनुरोध स्वीकार करते हैं। एक मिनट रुककर फिर कोशिश करें।',
    day: 'आज के मुफ़्त मॉडल अनुरोध खत्म हो गए। कल फिर कोशिश करें, दैनिक सीमा बढ़ाने के लिए OpenRouter क्रेडिट जोड़ें, या कोई दूसरा मॉडल चुनें।',
  },
  'zh-TW': {
    minute: '免費模型每分鐘約可發出 20 次請求，已達上限。請等一分鐘後再試。',
    day: '今天的免費模型請求次數已用完。請明天再試，或在 OpenRouter 加值以提高每日上限，也可以改用其他模型。',
  },
  vi: {
    minute: 'Mô hình miễn phí cho phép khoảng 20 yêu cầu mỗi phút. Hãy đợi một phút rồi thử lại.',
    day: 'Đã hết lượt yêu cầu mô hình miễn phí hôm nay. Hãy thử lại vào ngày mai, nạp thêm tín dụng OpenRouter để tăng giới hạn hằng ngày, hoặc chọn mô hình khác.',
  },
  tr: {
    minute:
      'Ücretsiz modeller dakikada yaklaşık 20 isteğe izin verir. Bir dakika bekleyip yeniden deneyin.',
    day: 'Bugünkü ücretsiz model istekleri bitti. Yarın yeniden deneyin, günlük sınırı artırmak için OpenRouter kredisi ekleyin veya başka bir model seçin.',
  },
  hu: {
    minute:
      'Az ingyenes modellek percenként nagyjából 20 kérést engednek. Várjon egy percet, majd próbálja újra.',
    day: 'A mai ingyenes kérések elfogytak. Próbálja újra holnap, töltsön fel OpenRouter-kreditet a napi korlát emeléséhez, vagy válasszon másik modellt.',
  },
}

/** The message for a free-tier limit in the UI language (unknown languages fall back to English). */
export function freeModelLimitText(lang: string, limit: FreeModelLimit): string {
  return (TEXT[lang as Lang] ?? TEXT.en)[limit]
}
