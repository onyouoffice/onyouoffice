import type { zh } from './zh'

export const ar = {
  title: 'الوكيل',
  toggle: 'لوحة الوكيل',
  close: 'إغلاق لوحة الوكيل',
  agentCodex: 'وكيل Codex',
  chooseFolder: 'اختيار مجلد…',
  changeFolder: 'تغيير المجلد',
  noFolder: 'اختر المجلد الذي يعمل فيه الوكيل.',
  introCodex:
    'يعمل {agent} على هذا الكمبيوتر بتسجيل دخولك أنت، وداخل هذا المجلد. ويمكنه تغيير الملفات في هذا المجلد، ويستأذن قبل تشغيل الأوامر التي ليست للقراءة فقط.',
  placeholder: 'اطلب من الوكيل العمل على الملفات في هذا المجلد',
  send: 'إرسال',
  stop: 'إيقاف',
  newChat: 'محادثة جديدة',
  starting: 'جارٍ بدء الوكيل…',
  working: 'جارٍ العمل…',
  permissionAsk: 'الوكيل يطلب الإذن',
  allowOnce: 'السماح مرة واحدة',
  deny: 'رفض',
  allowed: 'تم السماح',
  denied: 'تم الرفض',
  dropped: 'لم تتم الإجابة: انتهى الدور',
  toolRunning: 'قيد التشغيل',
  toolDone: 'تم',
  toolFailed: 'فشل',
  stopped: 'تم الإيقاف.',
  ended: 'توقف الوكيل. ستبدأ رسالتك التالية محادثة جديدة.',
  editsNote:
    'تم تغيير ملفات. تتحدّث علامات تبويب Markdown وHTML التي لا تحتوي على تغييرات غير محفوظة تلقائيًا؛ أعد فتح المستندات الأخرى لرؤية التغييرات، وتجنّب حفظ نسخة مفتوحة فوقها.',
} satisfies Record<keyof typeof zh, string>
