import { htmlDir, type Lang } from '@genoffice/i18n'
import { strings } from './strings'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import type { RecentEntry } from '../../shared/home-api'
import { FileBadge } from './file-badge'
import './home-recent-strip.css'

/** how many recent documents the empty Home start screen shows */
export const HOME_RECENT_MAX = 3

export interface HomeRecentStripProps {
  entries: readonly RecentEntry[]
  removeLabel: string
  onRemove: (path: string) => void
  onOpenPath: (path: string) => void
  onSeeAll: () => void
  formatTime: (mtimeMs: number) => string
  locationOf: (path: string) => string
  lang: Lang
}

function stripText(lang: Lang): { title: string; seeAll: string } {
  if (lang === 'ko') return { title: '최근 문서', seeAll: '전체 보기 →' }
  const arrow = htmlDir(lang) === 'rtl' ? '←' : '→'
  return { title: strings[lang].secRecent, seeAll: `${CHAT_HOME_STRINGS[lang].seeAll} ${arrow}` }
}

/** a quiet list of the latest documents under Quick create; renders nothing
    when there are no recents so the empty start screen stays clean */
export function HomeRecentStrip({
  entries,
  onOpenPath,
  removeLabel,
  onRemove,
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
                aria-keyshortcuts="Delete Backspace"
                onKeyDown={(event) => {
                  if (
                    (event.key !== 'Delete' && event.key !== 'Backspace') ||
                    event.repeat ||
                    event.nativeEvent.isComposing ||
                    event.defaultPrevented ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.altKey ||
                    event.shiftKey
                  )
                    return
                  event.preventDefault()
                  event.stopPropagation()
                  onRemove(entry.path)
                }}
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
              <button
                type="button"
                className="home-recent-remove"
                title={removeLabel}
                aria-label={removeLabel + ' · ' + entry.name}
                onClick={() => onRemove(entry.path)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M3 3l8 8M11 3l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
