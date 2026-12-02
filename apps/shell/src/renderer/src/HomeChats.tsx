import { useRef, useState, type ReactElement } from 'react'
import { useImeEnterGuard } from '@genoffice/ui'
import { useI18n } from './locale'
import { askChatStrings } from './ask-chat/ask-chat-strings'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import { homeChatsActions, useHomeChats } from './home-chats-store'

/**
 * The Home sidebar's conversation list, under the main nav: "New chat", then
 * the stored conversations newest first, by their names (the reader's, else
 * the automatic one). Clicking one opens it in Home's chat; the pencil and ×
 * rename and delete it like the old chip row did. The transcripts and the
 * actions stay with KbAskPanel (see home-chats-store).
 */
export function HomeChats({
  homeActive,
  onShowHome,
}: {
  /** Home's chat is the view on screen, so the open conversation is marked */
  homeActive: boolean
  /** switch the main area to Home's chat */
  onShowHome: () => void
}): ReactElement {
  const { t, lang } = useI18n()
  const s = CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en
  const chatText = askChatStrings(lang)
  const { threads, activeChat, newChat } = useHomeChats()
  const [collapsed, toggleCollapsed] = useCollapsedSection(CHATS_COLLAPSED_KEY)
  // the empty conversation New chat opened is the one on screen
  const newChatCurrent = homeActive && newChat === true
  const imeEnter = useImeEnterGuard()
  const [renaming, setRenamingState] = useState<{ chatId: string; draft: string } | null>(null)
  /** the synchronous copy: a blur right after Escape must not commit the abandoned draft */
  const renamingRef = useRef<{ chatId: string; draft: string } | null>(null)
  const setRenaming = (next: { chatId: string; draft: string } | null): void => {
    renamingRef.current = next
    setRenamingState(next)
  }
  const commitRename = (): void => {
    const current = renamingRef.current
    if (!current) return
    setRenaming(null)
    homeChatsActions()?.rename(current.chatId, current.draft)
  }

  const [showAll, setShowAll] = useState(false)
  const groupText = lang === 'ko' ? GROUP_TEXT.ko : GROUP_TEXT.en
  // a folded Chats section lists nothing under its header
  const groups = collapsed
    ? []
    : groupThreads(showAll ? threads : threads.slice(0, RECENT_LIMIT), groupText)

  return (
    <section className="home-chats" aria-label={s.chats}>
      <button
        type="button"
        className="home-chats-head sidebar-section-toggle"
        aria-expanded={!collapsed}
        onClick={toggleCollapsed}
      >
        <SectionChevron open={!collapsed} />
        <span>{s.chats}</span>
      </button>
      <button
        type="button"
        className={`home-chats-new${newChatCurrent ? ' active' : ''}`}
        aria-current={newChatCurrent ? 'page' : undefined}
        onClick={() => {
          onShowHome()
          // an empty conversation in the chat layout, not Home's start screen
          homeChatsActions()?.start({ focus: true, view: 'chat' })
        }}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <span>{s.newChat}</span>
      </button>
      {groups.map((group) => (
        <div key={group.key} className="home-chats-group">
          <div className="home-chats-group-label">{group.label}</div>
          <ul className="home-chats-list">
            {group.items.map((thread) => {
              const current = homeActive && thread.chatId === activeChat
              return (
                <li key={thread.chatId} className={`home-chat-row${current ? ' active' : ''}`}>
                  {renaming?.chatId === thread.chatId ? (
                    <input
                      className="home-chat-rename"
                      aria-label={chatText.threadNameInput}
                      value={renaming.draft}
                      maxLength={120}
                      autoFocus
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) =>
                        setRenaming({ chatId: thread.chatId, draft: event.target.value })
                      }
                      onCompositionStart={imeEnter.handleCompositionStart}
                      onCompositionEnd={imeEnter.handleCompositionEnd}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.preventDefault()
                          event.stopPropagation()
                          setRenaming(null)
                        } else if (
                          event.key === 'Enter' &&
                          !imeEnter.isImeConfirm(event.nativeEvent)
                        ) {
                          event.preventDefault()
                          commitRename()
                        }
                      }}
                      onBlur={commitRename}
                    />
                  ) : (
                    <button
                      type="button"
                      className="home-chat-open"
                      aria-current={current ? 'page' : undefined}
                      title={thread.label}
                      onClick={() => {
                        onShowHome()
                        homeChatsActions()?.open(thread.chatId)
                      }}
                      onDoubleClick={() =>
                        setRenaming({ chatId: thread.chatId, draft: thread.title ?? thread.label })
                      }
                      onKeyDown={(event) => {
                        if (event.key !== 'F2') return
                        event.preventDefault()
                        setRenaming({ chatId: thread.chatId, draft: thread.title ?? thread.label })
                      }}
                    >
                      {thread.label}
                    </button>
                  )}
                  {renaming?.chatId !== thread.chatId && (
                    <span className="home-chat-tools">
                      <button
                        type="button"
                        className="home-chat-tool"
                        aria-label={chatText.threadRenameLabel.replace('{label}', thread.label)}
                        title={chatText.threadRename}
                        onClick={() =>
                          setRenaming({
                            chatId: thread.chatId,
                            draft: thread.title ?? thread.label,
                          })
                        }
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="home-chat-tool home-chat-del"
                        aria-label={t('askThreadDelete', { label: thread.label })}
                        title={t('askThreadDelete', { label: thread.label })}
                        onClick={() => homeChatsActions()?.remove(thread.chatId, thread.label)}
                      >
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 4l8 8M12 4l-8 8"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {!collapsed && threads.length > RECENT_LIMIT && (
        <button type="button" className="home-chats-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? groupText.less : groupText.all.replace('{n}', String(threads.length))}
        </button>
      )}
    </section>
  )
}

/** the sidebar lists this many conversations until "Show all" */
const RECENT_LIMIT = 5

/** the Chats section folded away survives a reload */
const CHATS_COLLAPSED_KEY = 'home.chatsCollapsed'

/**
 * A sidebar section header's folded state, kept in localStorage (expanded by
 * default; private mode or a full quota keeps it for this session only).
 */
export function useCollapsedSection(key: string): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  const toggle = (): void => {
    const next = !collapsed
    setCollapsed(next)
    try {
      if (next) localStorage.setItem(key, '1')
      else localStorage.removeItem(key)
    } catch {
      // storage unavailable: the state lasts for this session
    }
  }
  return [collapsed, toggle]
}

/** the chevron of a collapsible sidebar header: right when folded, down when open */
export function SectionChevron({ open }: { open: boolean }): ReactElement {
  return (
    <svg
      className={`sidebar-section-chevron${open ? ' open' : ''}`}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      <path
        d="M4.5 2.5l4 3.5-4 3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

const GROUP_TEXT = {
  en: {
    today: 'Today',
    yesterday: 'Yesterday',
    week: 'Previous 7 days',
    older: 'Older',
    all: 'Show all ({n})',
    less: 'Show less',
  },
  ko: {
    today: '오늘',
    yesterday: '어제',
    week: '지난 7일',
    older: '이전',
    all: '모두 보기 ({n})',
    less: '접기',
  },
} as const

type GroupText = (typeof GROUP_TEXT)['en'] | (typeof GROUP_TEXT)['ko']

/** newest-first threads into Today / Yesterday / Previous 7 days / Older, empty groups dropped */
export function groupThreads<T extends { updatedAt: string }>(
  threads: readonly T[],
  text: GroupText,
  now: Date = new Date(),
): Array<{ key: string; label: string; items: T[] }> {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const DAY = 86_400_000
  const keyOf = (t: T): 'today' | 'yesterday' | 'week' | 'older' => {
    const at = Date.parse(t.updatedAt)
    if (!Number.isFinite(at) || at >= day) return 'today'
    if (at >= day - DAY) return 'yesterday'
    if (at >= day - 7 * DAY) return 'week'
    return 'older'
  }
  const order = ['today', 'yesterday', 'week', 'older'] as const
  return order
    .map((key) => ({ key, label: text[key], items: threads.filter((t) => keyOf(t) === key) }))
    .filter((g) => g.items.length > 0)
}
