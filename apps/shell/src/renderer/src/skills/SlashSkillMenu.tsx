import { useEffect, useMemo, useState } from 'react'
import {
  countByCategory,
  PICKER_CATEGORIES,
  slashSuggestions,
  type PickerCategory,
  type PickerItem,
  type RegisteredSkill,
  type SlashToken,
} from '@genoffice/agent-core/skills-engine'
import type { Lang } from '@genoffice/i18n'
import { CHAT_EDITOR, refreshSkillLibrary, withSlashCommand } from './skill-library'
import { skillsStrings, type SkillsStrings } from './skills-strings'
import './skills.css'

/** the most rows the menu lists at once */
export const SLASH_LIST_CAP = 30

export const CATEGORY_LABEL: Record<PickerCategory, keyof SkillsStrings> = {
  all: 'catAll',
  'open-source': 'catOpenSource',
  'built-in': 'catBuiltIn',
  personal: 'catPersonal',
}

export interface SlashMenuState {
  open: boolean
  token: SlashToken | null
  items: PickerItem<RegisteredSkill>[]
  counts: Record<PickerCategory, number> | null
  category: PickerCategory
  setCategory: (c: PickerCategory) => void
  index: number
  setIndex: (update: (i: number) => number) => void
  dismiss: () => void
}

/**
 * The `/` menu's state for a composer draft. It opens while the caret is in
 * a slash token at the end of the draft (`parseSlashToken`) and lists only
 * enabled skills that have a command and are offered in chat.
 */
export function useSlashMenu(
  skills: readonly RegisteredSkill[],
  draft: string,
  blocked: boolean,
): SlashMenuState {
  const [category, setCategory] = useState<PickerCategory>('all')
  const [index, setIndexState] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const commandSkills = useMemo(() => withSlashCommand(skills), [skills])
  const result = useMemo(() => {
    if (blocked) return null
    const found = slashSuggestions(commandSkills, draft, {
      editor: CHAT_EDITOR,
      category,
      caret: draft.length,
    })
    // only a leading command runs (resolveSlashInvocation), so only one opens the menu
    return found && isLeadingToken(draft, found.token) ? found : null
  }, [blocked, commandSkills, draft, category])
  const query = result?.token.query ?? null
  // counted from the same command-only list, so a tab's number matches what it shows
  const counts = useMemo(
    () => (query === null ? null : countByCategory(commandSkills, { query, editor: CHAT_EDITOR })),
    [commandSkills, query],
  )
  // a new query or tab is a new list: the highlight restarts and Escape's dismissal lifts
  useEffect(() => {
    setIndexState(0)
    setDismissed(false)
  }, [query])
  // opening the menu re-reads the personal library, in case another window changed it
  const opened = query !== null
  useEffect(() => {
    if (opened) void refreshSkillLibrary()
  }, [opened])
  useEffect(() => setIndexState(0), [category])
  return {
    open: result !== null && !dismissed,
    token: result?.token ?? null,
    items: (result?.items ?? []).slice(0, SLASH_LIST_CAP),
    counts,
    category,
    setCategory,
    index,
    setIndex: (update) => setIndexState(update),
    dismiss: () => setDismissed(true),
  }
}

/** the token is the message's first word: nothing but whitespace before its `/` */
export function isLeadingToken(draft: string, token: SlashToken): boolean {
  return draft.slice(0, token.start).trim() === ''
}

export function SlashSkillMenu({
  lang,
  menu,
  onPick,
}: {
  lang: Lang
  menu: SlashMenuState
  onPick: (skill: RegisteredSkill) => void
}): React.JSX.Element | null {
  if (!menu.open) return null
  const s = skillsStrings(lang)
  const active = Math.min(menu.index, menu.items.length - 1)
  return (
    <div className="kb-ask-mention kb-ask-slash" aria-label={s.slashTitle}>
      <div className="kb-ask-slash-tabs" role="tablist" aria-label={s.slashTitle}>
        {PICKER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === menu.category}
            className={c.id === menu.category ? 'kb-ask-slash-tab active' : 'kb-ask-slash-tab'}
            // a mouse press keeps the caret in the composer; the click (or a key) switches the tab
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => menu.setCategory(c.id)}
          >
            {s[CATEGORY_LABEL[c.id]]}
            {menu.counts && <span className="kb-ask-slash-count">{menu.counts[c.id]}</span>}
          </button>
        ))}
      </div>
      {menu.items.length === 0 ? (
        <div className="kb-ask-mention-none" role="status">
          {s.slashEmpty}
        </div>
      ) : (
        <div className="kb-ask-slash-list" role="listbox" aria-label={s.slashTitle}>
          {menu.items.map(({ skill }, index) => (
            <button
              key={skill.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={index === active ? 'kb-ask-mention-row active' : 'kb-ask-mention-row'}
              title={skill.description}
              ref={index === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
              onMouseDown={(event) => {
                event.preventDefault()
                onPick(skill)
              }}
            >
              <span className="kb-ask-slash-cmd">/{skill.slashCommand}</span>
              <span className="kb-ask-slash-text">
                <span className="kb-ask-mention-name">{skill.name}</span>
                <span className="kb-ask-slash-desc">{skill.description}</span>
              </span>
              {skill.openSource && <LicenseBadge license={skill.openSource.license} />}
            </button>
          ))}
        </div>
      )}
      <div className="kb-ask-slash-hint">{s.slashHint}</div>
    </div>
  )
}

export function LicenseBadge({ license }: { license: string }): React.JSX.Element {
  return <span className="skill-license-badge">{license}</span>
}
