import React, { useEffect, useId, useRef, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { creditsLabel, onyouText } from './shared'
import { formatDate, formatWholeCredits, isLowBalance, type OnyouSettingsView } from './view-model'

/**
 * The composer's credits button. Answers carry no per-turn cost line; the
 * reader opens this when they want to know what is left, the way a usage
 * meter works in other AI apps: a bar, the number left, and what it is
 * measured against (the free grant or the monthly plan).
 */
export function OnyouUsageButton({
  lang,
  balanceUnits,
  loadSettings,
  onAddCredits,
  onOpenBilling,
}: {
  readonly lang: Lang
  readonly balanceUnits: number | null
  readonly loadSettings: () => Promise<OnyouSettingsView | null>
  /** absent while purchases are closed: neither button shows */
  readonly onAddCredits?: (() => void) | undefined
  readonly onOpenBilling: () => void
}): React.JSX.Element | null {
  const t = onyouText(lang)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<OnyouSettingsView | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    let alive = true
    void loadSettings()
      .then((v) => alive && setView(v))
      .catch(() => {})
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      alive = false
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
    // loadSettings is recreated each render; reload only when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (balanceUnits === null) return null
  const low = isLowBalance(balanceUnits)
  const total = usageTotal(view, balanceUnits)
  const ratio = total > 0 ? Math.max(0, Math.min(1, balanceUnits / total)) : 0
  const sub = view?.subscription
  const free = view?.balance
  let basis = ''
  let date = ''
  if (sub && sub.status === 'active') {
    basis = t('usageOfPlan', { n: formatWholeCredits(sub.units, lang) })
    if (sub.date) date = t('usageRenews', { date: formatDate(sub.date, lang) })
  } else if (free && free.freeUnits !== null) {
    basis = t('usageOfFree', { n: formatWholeCredits(free.freeGrantUnits, lang) })
    if (free.freeExpiresAt) date = t('freeEnds', { date: formatDate(free.freeExpiresAt, lang) })
  }

  return (
    <div className="oy-usage" ref={rootRef}>
      <button
        type="button"
        className={`oy-usage-btn${low ? ' low' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t('usageButton')}: ${creditsLabel(lang, balanceUnits)}`}
        data-tip={t('usageButton')}
        onClick={() => setOpen((v) => !v)}
      >
        <UsageRing ratio={ratio} />
      </button>
      {open && (
        <div id={panelId} className="oy-usage-panel" role="dialog" aria-label={t('usageTitle')}>
          <div className="oy-usage-title">{t('usageTitle')}</div>
          <div className={`oy-usage-bar${low ? ' low' : ''}`} aria-hidden="true">
            <span style={{ width: `${Math.round(ratio * 100)}%` }} />
          </div>
          <div className="oy-usage-left oy-num">
            {t('left', { n: creditsLabel(lang, balanceUnits) })}
          </div>
          {(basis || date) && (
            <div className="oy-usage-sub">{[basis, date].filter(Boolean).join(' · ')}</div>
          )}
          {onAddCredits && (
            <div className="oy-usage-actions">
              <button
                type="button"
                className="oy-btn sm primary"
                onClick={() => {
                  setOpen(false)
                  onAddCredits()
                }}
              >
                {t('addCredits')}
              </button>
              <button
                type="button"
                className="oy-btn sm"
                onClick={() => {
                  setOpen(false)
                  onOpenBilling()
                }}
              >
                {t('usageDetails')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** A small ring that fills with what is left, like a usage meter in other AI apps. */
function UsageRing({ ratio }: { readonly ratio: number }): React.JSX.Element {
  const r = 6
  const c = 2 * Math.PI * r
  return (
    <svg className="oy-usage-ring" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle className="track" cx="8" cy="8" r={r} />
      <circle
        className="fill"
        cx="8"
        cy="8"
        r={r}
        strokeDasharray={`${(c * ratio).toFixed(2)} ${c.toFixed(2)}`}
        transform="rotate(-90 8 8)"
      />
    </svg>
  )
}

/** What the bar measures against: the monthly plan, else the free grant, else the balance itself. */
export function usageTotal(view: OnyouSettingsView | null, balanceUnits: number): number {
  const sub = view?.subscription
  if (sub && sub.status === 'active') return Math.max(sub.units, balanceUnits)
  const free = view?.balance
  if (free && free.freeUnits !== null) return Math.max(free.freeGrantUnits, balanceUnits)
  return balanceUnits
}
