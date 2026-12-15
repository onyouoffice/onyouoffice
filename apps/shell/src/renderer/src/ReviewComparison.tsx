import { useEffect, useState } from 'react'
import type { ReviewPreview } from '@genoffice/ui/chat-column-bridge'
import { useI18n } from './locale'
import type { TabSummary } from '../../shared/tabs-api'

/** Re-read only while expanded. A new edit can invalidate the checkpoint
 * even if the file remains dirty and the title does not change. */
export function ReviewComparison({ tab, chat }: { tab: TabSummary; chat: string }) {
  const { lang } = useI18n()
  const ko = lang === 'ko'
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<ReviewPreview | null>()
  useEffect(() => {
    if (!open) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async () => {
      const result = await window.aiOfficeTabs.reviewPreview(tab.id, chat).catch(() => null)
      if (cancelled) return
      setPreview(result)
      if (result) timer = setTimeout(read, 2500)
    }
    void read()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, tab.id, chat])
  return (
    <details
      className="kb-comparison"
      onToggle={(event) => {
        setOpen(event.currentTarget.open)
        if (!event.currentTarget.open) setPreview(undefined)
      }}
    >
      <summary>{ko ? '변경 전후 비교' : 'Compare changes'}</summary>
      {open &&
        (preview === undefined ? (
          <div role="status">…</div>
        ) : !preview ? (
          <div className="kb-review-notice" role="status">
            {ko
              ? '비교할 수 있는 텍스트가 없습니다. 파일에서 직접 확인하세요.'
              : 'No text comparison available. Review the file directly.'}
          </div>
        ) : (
          <>
            <div className="kb-review-notice">
              {ko
                ? '텍스트와 셀 값만 표시합니다. 저장과 취소는 파일 단위로 적용됩니다.'
                : 'Text and cell values only. Save and undo apply to the file.'}
            </div>
            {preview.changes.map(({ location, before, after }, index) => (
              <div className="kb-change" key={index}>
                {location && (
                  <strong>
                    {tab.kind === 'slides' ? (ko ? '슬라이드 ' : 'Slide ') : ''}
                    <bdi>{location}</bdi>
                  </strong>
                )}
                <div className="kb-change-old">
                  <span>{ko ? '변경 전' : 'Before'}</span>
                  <bdi>{before || '∅'}</bdi>
                </div>
                <div className="kb-change-new">
                  <span>{ko ? '변경 후' : 'After'}</span>
                  <bdi>{after || '∅'}</bdi>
                </div>
              </div>
            ))}
            {preview.limited && (
              <div className="kb-review-notice">
                {ko
                  ? '일부만 표시됩니다. 전체 내용은 파일에서 확인하세요.'
                  : 'Partial preview. Open the file to see all changes.'}
              </div>
            )}
          </>
        ))}
    </details>
  )
}
