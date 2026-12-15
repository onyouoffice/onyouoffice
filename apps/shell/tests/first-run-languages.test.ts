import { expect, it } from 'vitest'
import { LANGS } from '@genoffice/i18n'
import { FIRST_RUN_STRINGS } from '../src/renderer/src/strings-first-run'
import { CHAT_HOME_STRINGS } from '../src/renderer/src/strings-chat-home'
import { quickSwitcherStrings } from '../src/renderer/src/QuickSwitcher'
import { HOME_HEADLINES } from '../src/shared/home-headlines'

it.each(LANGS)(
  'provides the first-run choices, example prompts and chat permissions in %s',
  (lang) => {
    const first = FIRST_RUN_STRINGS[lang]
    const home = CHAT_HOME_STRINGS[lang]
    const search = quickSwitcherStrings(lang)
    expect(first.useLocal.match(/\{name\}/g)).toHaveLength(1)
    expect(first.setupAsk).toContain('Gemini')
    expect(first.moreInSettings).toContain('Gemini')
    expect(first.findPlans).toContain('ChatGPT')
    expect(first.welcomeTitle).toHaveLength(2)
    expect(new Set(HOME_HEADLINES.map((line) => line[lang])).size).toBe(4)
    expect(home.suggestions.map((entry) => entry.ext)).toEqual(['pdf', 'xlsx', 'docx', 'pptx'])
    for (const entry of home.suggestions) {
      expect(entry.label.trim()).not.toBe('')
      expect(entry.prompt.trim()).not.toBe('')
    }

    const { modes, dropUnreadable, allow, deny } = home.permission
    expect(new Set(Object.values(modes).map((mode) => mode.label)).size).toBe(4)
    expect(dropUnreadable.match(/\{names\}/g)).toHaveLength(1)
    expect(allow).not.toBe(deny)
    expect(home.switchConfirm.confirm).not.toBe(home.switchConfirm.cancel)
    if (lang === 'en') return
    expect(first.welcomeTitle).not.toEqual(FIRST_RUN_STRINGS.en.welcomeTitle)
    expect(first.crashDesc).not.toBe(FIRST_RUN_STRINGS.en.crashDesc)
    expect(search.placeholder).not.toBe(quickSwitcherStrings('en').placeholder)
    expect(home.newChat).not.toBe(CHAT_HOME_STRINGS.en.newChat)
    expect(modes.full.description).not.toBe(CHAT_HOME_STRINGS.en.permission.modes.full.description)
    for (const line of HOME_HEADLINES) expect(line[lang]).not.toBe(line.en)
  },
)
