import { useEffect, useRef, useState } from 'react'
import { PROJECTS_LABELS } from '@genoffice/ui'
import { supportsAiDiscard, type TabSummary } from '../../shared/tabs-api'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import { ReviewComparison } from './ReviewComparison'
import { FileBadge } from './file-badge'
import { useI18n } from './locale'

export function reviewCandidates(
  tabs: readonly TabSummary[],
  chat: string,
  edited: ReadonlyMap<string, string>,
) {
  return tabs.filter(
    (tab) =>
      tab.kind !== 'home' &&
      tab.kind !== 'help' &&
      !tab.dormant &&
      (edited.get(tab.id) ?? tab.linkedChat ?? tab.chat) === chat,
  )
}

/** Only ask about this conversation's editors. A Save request may be cancelled,
 * so an item stays here until its own editor reports that it is clean. */
export function ChatReview({
  chat,
  edited,
  busy,
  onOpened,
}: {
  chat: string
  edited: ReadonlyMap<string, string>
  busy: boolean
  onOpened: () => void
}) {
  const { t, lang } = useI18n()
  const [rows, setRows] = useState<TabSummary[]>([])
  const [discarding, setDiscarding] = useState(false)
  const [outcome, setOutcome] = useState<{
    id: string
    ok: boolean
    edits: ReadonlyMap<string, string>
  } | null>(null)
  const checkUntil = useRef(0)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    const api = window.aiOfficeTabs
    if (!api?.reviewDirty) return
    let version = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = (tabs: TabSummary[]) => {
      const current = ++version
      clearTimeout(timer)
      const candidates = reviewCandidates(tabs, chat, edited)
      setRows((previous) => candidates.filter((tab) => previous.some((row) => row.id === tab.id)))
      if (!candidates.length) return
      const check = async () => {
        if (current !== version) return
        if (!document.hidden) {
          try {
            const dirty = new Set(await api.reviewDirty(candidates.map((tab) => tab.id)))
            if (current !== version) return
            setRows(candidates.filter((tab) => dirty.has(tab.id)))
          } catch {
            // An editor may be in the middle of a reload.
          }
        }
        if (current === version)
          timer = setTimeout(check, Date.now() < checkUntil.current ? 200 : 2500)
      }
      void check()
    }
    const unsubscribe = api.onChanged(update)
    void api
      .list()
      .then((tabs) => {
        if (version === 0) update(tabs)
      })
      .catch(() => {})
    return () => {
      version++
      clearTimeout(timer)
      unsubscribe()
    }
  }, [chat, edited, busy, refresh])
  if (!rows.length) return null
  const locked = busy || discarding
  const discardLabel = lang === 'ko' ? '수정 취소' : 'Undo edits'
  const discard = async (id: string) => {
    setDiscarding(true)
    try {
      const ok = await window.aiOfficeTabs.reviewDiscard(id).catch(() => false)
      setOutcome({ id, ok, edits: edited })
      checkUntil.current = Date.now() + 1200
      setRefresh((n) => n + 1)
    } finally {
      setDiscarding(false)
    }
  }
  const label = (PROJECTS_LABELS[lang] ?? PROJECTS_LABELS.en).save
  return (
    <div className="kb-review">
      <div className="kb-review-label">{CHAT_HOME_STRINGS[lang].unsavedFiles}</div>
      {rows.map((tab) => (
        <div key={tab.id}>
          <div className="kb-review-row">
            <button
              type="button"
              className="kb-review-name"
              disabled={discarding}
              title={tab.title}
              onClick={() => void window.aiOfficeTabs.activate(tab.id).then(onOpened)}
            >
              <FileBadge
                ext={
                  tab.kind === 'docs'
                    ? 'docx'
                    : tab.kind === 'sheets'
                      ? 'xlsx'
                      : tab.kind === 'slides'
                        ? 'pptx'
                        : tab.kind === 'markdown'
                          ? 'md'
                          : tab.kind
                }
                size={18}
              />
              <span>{tab.title}</span>
              {!tab.active && <span className="kb-review-open">{t('open')}</span>}
            </button>
            {tab.active && (
              <button
                type="button"
                className="kb-ask-action"
                aria-label={label + ' · ' + tab.title}
                disabled={locked}
                onClick={() => {
                  // The menu command returns before the editor finishes writing.
                  checkUntil.current = Date.now() + 1200
                  void window.aiOfficeTabs
                    .reviewSave(tab.id)
                    .finally(() => setRefresh((n) => n + 1))
                }}
              >
                {label}
              </button>
            )}
            {tab.active &&
              // A restored link can identify an unsaved file, but cannot reconstruct its undo history.
              (edited.has(tab.id) || (!tab.linkedChat && tab.chat === chat)) &&
              supportsAiDiscard(tab.kind) &&
              (outcome?.id !== tab.id || outcome.edits !== edited || !outcome.ok) && (
                <button
                  type="button"
                  className="kb-ask-action kb-review-discard"
                  aria-label={discardLabel + ' · ' + tab.title}
                  title={
                    lang === 'ko'
                      ? '이 파일에서 채팅으로 적용한 수정만 취소합니다.'
                      : 'Undo only the edits made through chat in this file.'
                  }
                  disabled={locked}
                  onClick={() => void discard(tab.id)}
                >
                  {discardLabel}
                </button>
              )}
            <button
              type="button"
              className="kb-ask-action"
              aria-label={t('closeTab') + ' · ' + tab.title}
              title={t('closeTab')}
              disabled={locked}
              onClick={() => void window.aiOfficeTabs.close(tab.id)}
            >
              ×
            </button>
          </div>
          {tab.active &&
            !locked &&
            edited.get(tab.id) === chat &&
            supportsAiDiscard(tab.kind) &&
            (outcome?.id !== tab.id || outcome.edits !== edited || !outcome.ok) && (
              <ReviewComparison key={chat} tab={tab} chat={chat} />
            )}
        </div>
      ))}
      {outcome &&
        !outcome.ok &&
        outcome.edits === edited &&
        rows.some((t) => t.id === outcome.id && t.active) && (
          <div className="kb-review-notice" role="status">
            {lang === 'ko'
              ? '채팅에서 적용한 수정만 되돌릴 수 없어 파일을 그대로 두었습니다.'
              : 'Could not undo just the edits made through chat. Your file is unchanged.'}
          </div>
        )}
    </div>
  )
}
