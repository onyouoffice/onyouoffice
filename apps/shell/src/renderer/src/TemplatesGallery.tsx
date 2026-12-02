import { useEffect, useState, type ReactElement } from 'react'
import { useI18n } from './locale'
import { FileBadge } from './file-badge'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import { TEMPLATES_STRINGS } from './strings-templates'
import type { TemplateEntry } from '../../shared/template'

/**
 * Home's Templates view: one card per shipped template (skills/templates).
 * The card starts a new untitled document from it; "Use with AI" does the
 * same and opens the AI panel with the template's guidance attached.
 * The renderer holds ids only; the main process resolves every file.
 */
export function TemplatesGallery({ dir }: { dir?: string }): ReactElement {
  const { lang } = useI18n()
  const s = TEMPLATES_STRINGS[lang] ?? TEMPLATES_STRINGS.en
  const templates = useTemplates()

  return (
    <main className="content">
      <section className="templates" aria-label={s.nav}>
        <div className="section-head">
          <span className="section-label">{s.nav}</span>
        </div>
        <p className="templates-intro">{s.intro}</p>
        {templates !== null && templates.length === 0 && (
          <p className="templates-empty">{s.empty}</p>
        )}
        <ul className="templates-grid">
          {(templates ?? []).map((tpl) => (
            <TemplateCard key={tpl.id} tpl={tpl} dir={dir} />
          ))}
        </ul>
      </section>
    </main>
  )
}

/** the Featured strip's category tabs; a kind tab shows that kind's templates only */
export type FeaturedTab = 'all' | TemplateEntry['kind'] | 'md' | 'html' | 'pdf'

const FEATURED_TABS: readonly FeaturedTab[] = ['all', 'docx', 'xlsx', 'pptx', 'md', 'html', 'pdf']

/** a "new blank file" card for one kind, from Home's create list */
export interface NewKindItem {
  ext: string
  title: string
  action: () => unknown
}

/**
 * The Featured strip under the Home composer: a few of the gallery's own
 * cards, one of each kind first, category tabs to narrow them to one kind,
 * and the way to the whole gallery.
 */
export function FeaturedTemplates({
  dir,
  onSeeAll,
  newItems = [],
}: {
  dir?: string
  onSeeAll: () => void
  /** blank-file cards per kind; a kind tab lists its blank card first */
  newItems?: readonly NewKindItem[]
}): ReactElement | null {
  const { lang } = useI18n()
  const s = CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en
  const templates = useTemplates()
  const [tab, setTab] = useState<FeaturedTab>('all')
  const all = templates ?? []
  // a kind with nothing to show gets no tab
  const blankFor = (id: FeaturedTab) =>
    id === 'all' ? undefined : newItems.find((item) => item.ext === id)
  const tabs = FEATURED_TABS.filter(
    (id) =>
      id === 'all' ||
      all.some((tpl) => tpl.kind === id) ||
      newItems.some((item) => item.ext === id),
  )
  const active = tabs.includes(tab) ? tab : 'all'
  const blank = blankFor(active)
  // Home shows the representative picks (two rows); the Templates view lists everything
  const featured = featuredTemplates(
    all,
    active,
    blankFor(active) ? FEATURED_MAX - 1 : FEATURED_MAX,
  )
  if (all.length === 0 && newItems.length === 0) return null
  const tabLabel: Record<FeaturedTab, string> = {
    all: s.featuredAll,
    docx: s.featuredDocs,
    xlsx: s.featuredSheets,
    pptx: s.featuredSlides,
    md: 'Markdown',
    html: 'HTML',
    pdf: 'PDF',
  }
  return (
    <section className="featured-templates" aria-label={s.featured}>
      <div className="section-head featured-head">
        <h2 className="featured-heading">
          {s.templatesHeading ?? CHAT_HOME_STRINGS.en.templatesHeading}
        </h2>
        <div className="featured-tabs" role="tablist" aria-label={s.featuredTabs}>
          {tabs.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === active}
              className={`featured-tab${id === active ? ' active' : ''}`}
              onClick={() => setTab(id)}
            >
              {tabLabel[id]}
            </button>
          ))}
        </div>
        <button type="button" className="featured-browse" onClick={onSeeAll}>
          {s.browseAll ?? CHAT_HOME_STRINGS.en.browseAll} →
        </button>
      </div>
      {/* keyed by tab, so a switch re-runs the grid's entrance animation */}
      <ul key={active} className="templates-grid featured-grid">
        {blank && (
          <li className="template-card template-blank">
            <button type="button" className="template-open" onClick={() => void blank.action()}>
              <span className="template-thumb">
                <span className="template-plus" aria-hidden="true">
                  +
                </span>
              </span>
              <span className="template-meta">
                <FileBadge ext={blank.ext} size={16} />
                <span className="template-title">
                  {(s.newPrefix ?? CHAT_HOME_STRINGS.en.newPrefix) + ' ' + blank.title}
                </span>
                <span className="template-ext">.{blank.ext}</span>
              </span>
            </button>
          </li>
        )}
        {featured.map((tpl) => (
          <TemplateCard key={tpl.id} tpl={tpl} dir={dir} />
        ))}
      </ul>
    </section>
  )
}

/** the Featured picks, in this order: a document, a sheet and a deck before the rest */
export const FEATURED_TEMPLATE_IDS = [
  'template-resume',
  'template-monthly-budget',
  'template-pitch-deck',
  'template-meeting-minutes',
  'template-weekly-plan',
  'template-project-proposal',
] as const

/** at most this many Featured cards (two rows of four on a wide Home) */
export const FEATURED_MAX = 8

/**
 * The Featured cards out of what the gallery lists: the picks that exist, in
 * pick order, topped up from the rest of the gallery when some are missing.
 * A kind narrows both to that kind's templates.
 */
export function featuredTemplates(
  all: readonly TemplateEntry[],
  tab: FeaturedTab = 'all',
  max: number = FEATURED_MAX,
): TemplateEntry[] {
  const pool = tab === 'all' ? all : all.filter((tpl) => tpl.kind === tab)
  const byId = new Map(pool.map((tpl) => [tpl.id, tpl]))
  const picked = FEATURED_TEMPLATE_IDS.flatMap((id) => {
    const tpl = byId.get(id)
    return tpl ? [tpl] : []
  })
  const rest = pool.filter((tpl) => !picked.includes(tpl))
  return [...picked, ...rest].slice(0, max)
}

/** the shipped templates, re-read when the UI language changes (the card texts follow it) */
function useTemplates(): TemplateEntry[] | null {
  const { lang } = useI18n()
  const [templates, setTemplates] = useState<TemplateEntry[] | null>(null)
  useEffect(() => {
    let alive = true
    window.aiOffice
      .listTemplates()
      .then((list) => alive && setTemplates(list))
      .catch(() => alive && setTemplates([]))
    return () => {
      alive = false
    }
  }, [lang])
  return templates
}

function TemplateCard({
  tpl,
  dir,
}: {
  tpl: TemplateEntry
  dir?: string | undefined
}): ReactElement {
  const { lang } = useI18n()
  const s = TEMPLATES_STRINGS[lang] ?? TEMPLATES_STRINGS.en
  const open = (withAi: boolean) =>
    void window.aiOffice.newFromTemplate(tpl.id, { withAi, ...(dir ? { dir } : {}) })
  return (
    <li className="template-card">
      <button
        type="button"
        className="template-open"
        title={tpl.description}
        aria-label={s.newFrom.replace('{title}', tpl.title)}
        onClick={() => open(false)}
      >
        <span className="template-thumb">
          {tpl.thumbnail ? (
            <img src={tpl.thumbnail} alt="" draggable={false} />
          ) : (
            <FileBadge ext={tpl.kind} size={40} />
          )}
        </span>
        <span className="template-meta">
          <FileBadge ext={tpl.kind} size={16} />
          <span className="template-title">{tpl.title}</span>
          <span className="template-ext">.{tpl.kind}</span>
        </span>
      </button>
    </li>
  )
}
