import type { Lang } from '@genoffice/i18n'
import type { RecentEntry } from '../../shared/home-api'
import { FileBadge } from './file-badge'
import './home-recent-strip.css'

/** how many recent documents the empty Home start screen shows */
export const HOME_RECENT_MAX = 3

export interface HomeRecentStripProps {
  entries: readonly RecentEntry[]
  onOpenPath: (path: string) => void
  onSeeAll: () => void
  formatTime: (mtimeMs: number) => string
  locationOf: (path: string) => string
  lang: Lang
}

const STRIP_TEXT: Partial<Record<Lang, { title: string; seeAll: string }>> = {
  en: { title: 'Recent', seeAll: 'See all →' },
  ko: { title: '최근 문서', seeAll: '전체 보기 →' },
}

function stripText(lang: Lang): { title: string; seeAll: string } {
  return STRIP_TEXT[lang] ?? STRIP_TEXT.en!
}

/** a quiet list of the latest documents under Quick create; renders nothing
    when there are no recents so the empty start screen stays clean */
export function HomeRecentStrip({
  entries,
  onOpenPath,
  onSeeAll,
  formatTime,
  locationOf,
  lang,
}: HomeRecentStripProps) {
  if (entries.length === 0) return null
  const text = stripText(lang)
  const shown = entries.slice(0, HOME_RECENT_MAX)
  return (
    <section className="home-recent-strip" data-testid="home-recent-strip">
      <div className="home-recent-head">
        <h2 className="home-recent-title">{text.title}</h2>
        <button
          type="button"
          className="home-recent-see-all"
          data-testid="home-recent-see-all"
          onClick={() => onSeeAll()}
        >
          {text.seeAll}
        </button>
      </div>
      <ul className="home-recent-list">
        {shown.map((entry) => {
          const location = locationOf(entry.path)
          const time = formatTime(entry.mtimeMs)
          return (
            <li key={entry.path}>
              <button
                type="button"
                className="home-recent-row"
                data-testid="home-recent-row"
                title={entry.path}
                onClick={() => onOpenPath(entry.path)}
              >
                <span className="home-recent-icon">
                  <FileBadge ext={entry.ext} size={18} />
                </span>
                <span className="home-recent-name">{entry.name}</span>
                <span className="home-recent-meta">
                  {location ? <span className="home-recent-location">{location}</span> : null}
                  <span className="home-recent-time">{time}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
