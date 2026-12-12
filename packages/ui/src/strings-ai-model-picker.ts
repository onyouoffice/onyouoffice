import type { Lang } from '@genoffice/i18n'

export interface AiModelPickerStrings {
  /** chip tooltip / list heading */
  title: string
  /** chip text while no provider is usable yet */
  choose: string
  /** last row: jump to Settings › AI Model */
  manage: string
  /** group names of the two plan providers */
  chatgptPlan: string
  googlePlan: string
  /** OpenRouter's router model (openrouter/auto) */
  auto: string
}

export const AI_MODEL_PICKER_STRINGS: Record<Lang, AiModelPickerStrings> = {
  zh: {
    title: '模型',
    choose: '选择模型',
    manage: '管理模型…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  en: {
    title: 'Model',
    choose: 'Choose model',
    manage: 'Manage models…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  ja: {
    title: 'モデル',
    choose: 'モデルを選択',
    manage: 'モデルを管理…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  ko: {
    title: '모델',
    choose: '모델 선택',
    manage: '모델 관리…',
    chatgptPlan: 'ChatGPT 요금제',
    googlePlan: 'Google AI 구독',
    auto: '자동 (가장 알맞은 모델)',
  },
  fr: {
    title: 'Modèle',
    choose: 'Choisir un modèle',
    manage: 'Gérer les modèles…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  de: {
    title: 'Modell',
    choose: 'Modell wählen',
    manage: 'Modelle verwalten…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  es: {
    title: 'Modelo',
    choose: 'Elegir modelo',
    manage: 'Gestionar modelos…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  th: {
    title: 'โมเดล',
    choose: 'เลือกโมเดล',
    manage: 'จัดการโมเดล…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  id: {
    title: 'Model',
    choose: 'Pilih model',
    manage: 'Kelola model…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  ru: {
    title: 'Модель',
    choose: 'Выбрать модель',
    manage: 'Управление моделями…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  ar: {
    title: 'النموذج',
    choose: 'اختيار النموذج',
    manage: 'إدارة النماذج…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  pt: {
    title: 'Modelo',
    choose: 'Escolher modelo',
    manage: 'Gerenciar modelos…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  it: {
    title: 'Modello',
    choose: 'Scegli modello',
    manage: 'Gestisci modelli…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  pl: {
    title: 'Model',
    choose: 'Wybierz model',
    manage: 'Zarządzaj modelami…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  cs: {
    title: 'Model',
    choose: 'Vybrat model',
    manage: 'Spravovat modely…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  nl: {
    title: 'Model',
    choose: 'Model kiezen',
    manage: 'Modellen beheren…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  ms: {
    title: 'Model',
    choose: 'Pilih model',
    manage: 'Urus model…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  he: {
    title: 'מודל',
    choose: 'בחירת מודל',
    manage: 'ניהול מודלים…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  hi: {
    title: 'मॉडल',
    choose: 'मॉडल चुनें',
    manage: 'मॉडल प्रबंधित करें…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  'zh-TW': {
    title: '模型',
    choose: '選擇模型',
    manage: '管理模型…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  vi: {
    title: 'Mô hình',
    choose: 'Chọn mô hình',
    manage: 'Quản lý mô hình…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  tr: {
    title: 'Model',
    choose: 'Model seç',
    manage: 'Modelleri yönet…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
  hu: {
    title: 'Modell',
    choose: 'Modell kiválasztása',
    manage: 'Modellek kezelése…',
    chatgptPlan: 'ChatGPT plan',
    googlePlan: 'Google AI plan',
    auto: 'Auto (best available)',
  },
}
