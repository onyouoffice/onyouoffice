import React, { useId, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { IconChevron, onyouText } from './shared'
import {
  formatCredits,
  isLowBalance,
  UNITS_PER_CREDIT,
  type OnyouReceiptRow,
  type OnyouReceiptView,
} from './view-model'

/**
 * One receipt per turn: "1.2 credits · 698 left". With two or more parts
 * (documents, a dictation through Onyou AI) the line opens a breakdown. Under
 * 10 credits left it turns amber and offers Add credits; no banner, no dialog.
 */
export function OnyouReceipt({
  lang,
  receipt,
  defaultOpen = false,
  offerAddCredits = true,
  onAddCredits,
}: {
  readonly lang: Lang
  readonly receipt: OnyouReceiptView
  readonly defaultOpen?: boolean
  /** false when a card in the same turn already offers it */
  readonly offerAddCredits?: boolean
  readonly onAddCredits: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const [open, setOpen] = useState(defaultOpen)
  const listId = useId()
  const low = isLowBalance(receipt.balanceUnits)
  const used = formatCredits(receipt.chargedUnits, lang)
  const usedText = t(receipt.chargedUnits === UNITS_PER_CREDIT ? 'creditsOne' : 'credits', {
    n: receipt.unconfirmed ? t('atLeast', { n: used }) : used,
  })
  const text =
    receipt.balanceUnits === null
      ? usedText
      : `${usedText} · ${t('left', { n: formatCredits(receipt.balanceUnits, lang) })}`
  const breakdown = receipt.rows.length >= 2

  return (
    <div className={`oy-receipt${low ? ' low' : ''}`}>
      <div className="oy-receipt-line">
        {breakdown ? (
          <button
            type="button"
            className="oy-receipt-toggle"
            aria-expanded={open}
            aria-controls={listId}
            title={t('showBreakdown')}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="oy-num">{text}</span>
            <IconChevron open={open} />
          </button>
        ) : (
          <span className="oy-num">{text}</span>
        )}
        {low && offerAddCredits && (
          <button type="button" className="oy-link warn" onClick={onAddCredits}>
            {t('addCredits')}
          </button>
        )}
      </div>
      {breakdown && open && (
        <dl id={listId} className="oy-receipt-rows">
          {receipt.rows.map((row, i) => (
            <div key={i}>
              <dt>{rowLabel(lang, row)}</dt>
              <dd className="oy-num">{formatCredits(row.units, lang)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

function rowLabel(lang: Lang, row: OnyouReceiptRow): string {
  if (row.kind === 'document') return row.name
  const t = onyouText(lang)
  if (row.kind === 'chat') return t('receiptChat')
  return row.seconds < 60
    ? t('voiceSeconds', { n: Math.max(1, Math.round(row.seconds)) })
    : t('voiceMinutes', { n: Math.round(row.seconds / 60) })
}

/**
 * The composer's "4.1 left" pill. Shown only while the balance is low; the
 * balance otherwise lives in the picker and in receipts.
 */
export function OnyouBalancePill({
  lang,
  balanceUnits,
  onAddCredits,
}: {
  readonly lang: Lang
  readonly balanceUnits: number | null
  readonly onAddCredits: () => void
}): React.JSX.Element | null {
  if (!isLowBalance(balanceUnits)) return null
  const t = onyouText(lang)
  const left = t('left', { n: formatCredits(balanceUnits ?? 0, lang) })
  return (
    <button
      type="button"
      className="oy-balance-pill"
      aria-label={`${left} · ${t('addCredits')}`}
      data-tip={t('addCredits')}
      onClick={onAddCredits}
    >
      {left}
    </button>
  )
}
