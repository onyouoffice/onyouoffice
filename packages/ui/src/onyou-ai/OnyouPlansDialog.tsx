import React, { useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { OnyouDialog } from './OnyouDialog'
import { creditsLabel, onyouText } from './shared'
import {
  editsFor,
  formatDate,
  formatPrice,
  formatWholeCredits,
  priceOf,
  yearlyOffer,
  type OnyouBalanceView,
  type OnyouPriceListView,
  type OnyouViewSku,
} from './view-model'

/** The one public contact shown in the app. */
export const ONYOU_SUPPORT_EMAIL = 'support@onyouoffice.com'

type Choice = 'plan' | 'topup_s' | 'topup_l'

/**
 * Add credits (3A): the monthly plan with a yearly switch, then the one-time
 * packs, one checkout button. Prices and currency come from the billing
 * country in `prices`, never from the UI language; KRW is shown with VAT.
 */
export function OnyouPlansDialog({
  lang,
  prices,
  balance,
  creditsPerEdit,
  busy = false,
  embedded = false,
  defaultYearly = false,
  onCheckout,
  onClose,
}: {
  readonly lang: Lang
  /** null while loading or when billing is unavailable */
  readonly prices: OnyouPriceListView | null
  readonly balance: OnyouBalanceView | null
  /** typical credits per edit (catalog), for the "About N edits" lines; null hides them */
  readonly creditsPerEdit: number | null
  readonly busy?: boolean
  readonly embedded?: boolean
  readonly defaultYearly?: boolean
  readonly onCheckout: (sku: OnyouViewSku) => void
  readonly onClose: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const [choice, setChoice] = useState<Choice>('plan')
  const [yearly, setYearly] = useState(defaultYearly)

  const monthly = prices && priceOf(prices, 'monthly')
  const offer = prices && yearlyOffer(prices)
  const packs = prices
    ? (['topup_s', 'topup_l'] as const).flatMap((sku) => {
        const item = priceOf(prices, sku)
        return item ? [item] : []
      })
    : []
  const sku: OnyouViewSku = choice === 'plan' ? (yearly && offer ? 'annual' : 'monthly') : choice
  const chosen = prices && priceOf(prices, sku)
  const cta = chosen
    ? sku === 'monthly'
      ? t('checkoutMonthly', { price: formatPrice(chosen.amount, prices!.currency) })
      : sku === 'annual'
        ? t('checkoutYearly', { price: formatPrice(chosen.amount, prices!.currency) })
        : t('checkoutOnce', { price: formatPrice(chosen.amount, prices!.currency) })
    : null

  const free = balance && balance.freeUnits !== null && balance.freeUnits > 0 ? balance : null

  return (
    <OnyouDialog
      label={t('plansTitle')}
      closeLabel={t('close')}
      className="oy-plans"
      embedded={embedded}
      onClose={onClose}
    >
      <h3 className="oy-dialog-title">{t('plansTitle')}</h3>
      {free ? (
        <div className="oy-balbar">
          <div className="oy-balbar-text">
            <span>
              {withBold(
                t('freeLeft', {
                  left: '\u0001' + formatWholeCredits(free.freeUnits ?? 0, lang) + '\u0001',
                  total: formatWholeCredits(free.freeGrantUnits, lang),
                }),
              )}
            </span>
            {free.freeExpiresAt !== null && (
              <small>{t('freeEnds', { date: formatDate(free.freeExpiresAt, lang) })}</small>
            )}
          </div>
          <div className="oy-bar" aria-hidden="true">
            <i
              style={{
                width: `${Math.min(100, Math.round(((free.freeUnits ?? 0) / free.freeGrantUnits) * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : balance ? (
        <div className="oy-balbar">
          <div className="oy-balbar-text">
            <b>{creditsLabel(lang, balance.balanceUnits)}</b>
          </div>
        </div>
      ) : null}

      {!prices ? (
        <p className="oy-fine" role="status">
          {t('pricesUnavailable')}
        </p>
      ) : (
        <div className="oy-plan-list" role="radiogroup" aria-label={t('plansTitle')}>
          {monthly && (
            <>
              <div className="oy-glabel">{t('everyMonth')}</div>
              <PlanRow
                selected={choice === 'plan'}
                onSelect={() => setChoice('plan')}
                title={t('monthlyTitle', { n: formatWholeCredits(monthly.units, lang) })}
                detail={
                  creditsPerEdit === null
                    ? t('monthlyRollover')
                    : t('monthlyDetail', {
                        edits: fmtInt(lang, editsFor(monthly.units, creditsPerEdit)),
                      })
                }
                price={formatPrice(
                  yearly && offer ? priceOf(prices, 'annual')!.amount : monthly.amount,
                  prices.currency,
                )}
                per={yearly && offer ? t('perYear') : t('perMonth')}
              >
                {offer && (
                  <label className="oy-yearly">
                    <input
                      type="checkbox"
                      role="switch"
                      className="oy-switch"
                      checked={yearly}
                      onChange={(e) => {
                        setYearly(e.target.checked)
                        setChoice('plan')
                      }}
                    />
                    <span>
                      {offer.kind === 'perMonth'
                        ? t('payYearlyPerMonth', { price: offer.price, perMonth: offer.perMonth })
                        : t('payYearlyOff', { price: offer.price, percent: offer.percent })}
                    </span>
                  </label>
                )}
              </PlanRow>
            </>
          )}
          {packs.length > 0 && <div className="oy-glabel">{t('oneTime')}</div>}
          {packs.map((item) => (
            <PlanRow
              key={item.sku}
              selected={choice === item.sku}
              onSelect={() => setChoice(item.sku as Choice)}
              title={creditsLabel(lang, item.units)}
              detail={
                creditsPerEdit === null
                  ? t('topupNeverExpire')
                  : t('topupDetail', {
                      edits: fmtInt(lang, editsFor(item.units, creditsPerEdit)),
                    })
              }
              price={formatPrice(item.amount, prices.currency)}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="oy-btn primary wide lg"
        disabled={!cta || busy}
        onClick={() => onCheckout(sku)}
      >
        {busy ? t('checkoutOpening') : (cta ?? t('plansTitle'))}
      </button>
      <p className="oy-fine">
        {[
          prices?.taxIncluded === false ? t('fineTaxAdded') : t('fineTaxIncluded'),
          ...(choice === 'plan' ? [t('fineRenewal')] : []),
          t('fineCredits'),
          t('fineRefund'),
          t('fineAdults'),
          t('help', { email: ONYOU_SUPPORT_EMAIL }),
        ].join(' ')}
      </p>
    </OnyouDialog>
  )
}

function fmtInt(lang: Lang, n: number): string {
  return new Intl.NumberFormat(lang).format(n)
}

/** "\u0001x\u0001" marks the number the design sets in bold inside a translated line. */
function withBold(text: string): React.ReactNode[] {
  return text.split('\u0001').map((part, i) => (i % 2 === 1 ? <b key={i}>{part}</b> : part))
}

function PlanRow({
  selected,
  onSelect,
  title,
  detail,
  price,
  per,
  children,
}: {
  readonly selected: boolean
  readonly onSelect: () => void
  readonly title: string
  readonly detail: string
  readonly price: string
  readonly per?: string
  readonly children?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className={`oy-plan${selected ? ' selected' : ''}`}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        className="oy-plan-main"
        onClick={onSelect}
      >
        <span className="oy-radio" aria-hidden="true" />
        <span className="oy-grow">
          <b>{title}</b>
          <small>{detail}</small>
        </span>
        <span className="oy-plan-price">
          <b className="oy-num">{price}</b>
          {per && <small>{per}</small>}
        </span>
      </button>
      {children}
    </div>
  )
}
