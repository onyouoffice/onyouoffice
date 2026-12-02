/** Dev-only entry for the Onyou AI preview (tools/onyou-ai-preview). */
import React from 'react'
import { createRoot } from 'react-dom/client'
import { isLang } from '@genoffice/i18n'
import '../../tokens.css'
import '../../ai-model-picker.css'
import '../onyou-ai.css'
import './preview.css'
import { OnyouAiPreview } from './OnyouAiPreview'

const params = new URLSearchParams(location.search)
const theme = params.get('theme')
// "system" leaves data-theme unset so the prefers-color-scheme block applies
if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
const langParam = params.get('lang')
const lang = isLang(langParam) ? langParam : 'en'
document.documentElement.lang = lang

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <OnyouAiPreview lang={lang} />
  </React.StrictMode>,
)
