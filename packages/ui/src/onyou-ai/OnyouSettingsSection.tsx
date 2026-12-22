import React, { useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { OnyouDialog } from './OnyouDialog'
import { ONYOU_SUPPORT_EMAIL } from './OnyouPlansDialog'
import { creditsLabel, IconExternal, OnyouAvatar, onyouText, withSlots } from './shared'
import {
  formatCredits,
  formatDate,
  formatShortDate,
  formatWholeCredits,
  type OnyouPurchaseView,
  type OnyouSettingsView,
  type OnyouSubscriptionView,
} from './view-model'

const METHOD_KEY = { google: 'methodGoogle', apple: 'methodApple', email: 'methodEmail' } as const

/**
 * Settings › Onyou AI: account, balance, subscription, purchases and delete.
 * Billing, cancelling and invoices happen on the payment provider's page in
 * the browser (the callbacks open it); deleting asks first.
 */
export function OnyouSettingsSection({
  lang,
  view,
  embedded = false,
  onSignIn,
  onAddCredits,
  onManageSubscription,
  onOpenReceipt,
  onOpenInvoices,
  onSignOut,
  onDeleteAccount,
  onOpenRefundPolicy,
}: {
  readonly lang: Lang
  /** null while signed out */
  readonly view: OnyouSettingsView | null
  /** the delete confirmation renders in place (dev preview) */
  readonly embedded?: boolean
  readonly onSignIn: () => void
  /** absent while purchases are closed: only what the account already has shows */
  readonly onAddCredits?: (() => void) | undefined
  readonly onManageSubscription: () => void
  readonly onOpenReceipt: (purchaseId: string) => void
  readonly onOpenInvoices: () => void
  readonly onSignOut: () => void
  readonly onDeleteAccount: () => void
  /** the refund policy, in the browser */
  readonly onOpenRefundPolicy: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const [confirming, setConfirming] = useState(false)

  if (!view) {
    return (
      <div className="oy-settings">
        <div className="oy-set-row">
          <p className="oy-grow oy-muted">{t('settingsSignedOut')}</p>
          <button type="button" className="oy-btn primary sm" onClick={onSignIn}>
            {t('signIn')}
          </button>
        </div>
      </div>
    )
  }

  const { account, balance, subscription } = view
  return (
    <div className="oy-settings">
      <div className="oy-set-row">
        {account ? (
          <>
            <OnyouAvatar name={account.name} email={account.email} size="lg" />
            <div className="oy-grow oy-set-who">
              <b>{account.name || account.email || t(METHOD_KEY[account.method])}</b>
              {account.email && (
                <small>
                  {t('signedInWith', {
                    email: account.email,
                    method: t(METHOD_KEY[account.method]),
                  })}
                </small>
              )}
            </div>
          </>
        ) : (
          <span className="oy-grow" />
        )}
        <button type="button" className="oy-btn sm" onClick={onSignOut}>
          {t('signOut')}
        </button>
      </div>

      <h4 className="oy-set-h">{t('creditsHeading')}</h4>
      <div className="oy-set-row">
        <div className="oy-grow">
          <div className="oy-set-balance">
            <b className="oy-num">{formatCredits(balance.balanceUnits, lang)}</b> {t('creditsWord')}
          </div>
          {view.usedSince !== null && (
            <small>
              {t('usedSince', {
                n: formatCredits(view.usedUnits, lang),
                date: formatShortDate(view.usedSince, lang),
              })}
            </small>
          )}
        </div>
        {onAddCredits && (
          <button type="button" className="oy-btn primary sm" onClick={onAddCredits}>
            {t('addCredits')}
          </button>
        )}
      </div>

      {(onAddCredits || subscription.status !== 'none') && (
        <h4 className="oy-set-h">{t('subscription')}</h4>
      )}
      {subscription.status === 'none' ? (
        onAddCredits && (
          <div className="oy-set-row">
            <div className="oy-grow">
              <b>{t('noSubscription')}</b>
              <small>
                {t('noSubscriptionDetail', { n: formatWholeCredits(subscription.planUnits, lang) })}
              </small>
            </div>
            <button type="button" className="oy-btn sm" onClick={onAddCredits}>
              {t('seePlans')}
            </button>
          </div>
        )
      ) : (
        <div className="oy-set-row">
          <div className="oy-grow">
            <b>
              {subscription.plan === 'annual'
                ? t('planAnnual', { price: subscription.price })
                : t('planMonthly', { price: subscription.price })}
            </b>
            {subscription.date !== null && (
              <small>
                {subscription.status === 'active'
                  ? t('renewsDetail', {
                      n: formatWholeCredits(subscription.units, lang),
                      date: formatShortDate(subscription.date, lang),
                    })
                  : t('canceledDetail', { date: formatDate(subscription.date, lang) })}
              </small>
            )}
          </div>
          <button
            type="button"
            className="oy-btn sm"
            aria-label={`${t('manageOrCancel')} (${t('opensInBrowser')})`}
            onClick={onManageSubscription}
          >
            {t('manageOrCancel')}
            <IconExternal />
          </button>
        </div>
      )}

      {(onAddCredits || view.purchases.length > 0) && (
        <h4 className="oy-set-h">{t('purchases')}</h4>
      )}
      {view.purchases.length === 0 ? (
        onAddCredits && <p className="oy-muted">{t('noPurchases')}</p>
      ) : (
        <div className="oy-set-table" role="table" aria-label={t('purchases')}>
          {view.purchases.map((p) => (
            <div key={p.id} className="oy-set-tr" role="row">
              <span role="cell" className="oy-muted">
                {formatDate(p.at, lang)}
              </span>
              <span role="cell">{purchaseLabel(lang, p)}</span>
              <span role="cell" className="oy-num">
                {p.amount}
              </span>
              <span role="cell">
                <button
                  type="button"
                  className="oy-link"
                  aria-label={`${t('receipt')} (${t('opensInBrowser')})`}
                  onClick={() => onOpenReceipt(p.id)}
                >
                  {t('receipt')}
                  <IconExternal />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="oy-set-foot">
        {(onAddCredits || subscription.status !== 'none' || view.purchases.length > 0) && (
          <button
            type="button"
            className="oy-link"
            aria-label={`${t('allInvoices')} (${t('opensInBrowser')})`}
            onClick={onOpenInvoices}
          >
            {t('allInvoices')}
            <IconExternal />
          </button>
        )}
        <span className="oy-grow" />
        <span className="oy-muted">{t('help', { email: ONYOU_SUPPORT_EMAIL })}</span>
      </div>

      <div className="oy-set-row oy-set-danger">
        <div className="oy-grow">
          <b>{t('deleteAccount')}</b>
          <small>{t('deleteDetail')}</small>
        </div>
        <button type="button" className="oy-btn sm danger" onClick={() => setConfirming(true)}>
          {t('deleteButton')}
        </button>
      </div>

      {confirming && (
        <OnyouDeleteConfirm
          lang={lang}
          embedded={embedded}
          balanceUnits={balance.balanceUnits}
          subscription={subscription}
          onOpenRefundPolicy={onOpenRefundPolicy}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            onDeleteAccount()
          }}
        />
      )}
    </div>
  )
}

function purchaseLabel(lang: Lang, p: OnyouPurchaseView): string {
  const t = onyouText(lang)
  const n = formatWholeCredits(p.units, lang)
  if (p.sku === 'monthly') return t('purchaseMonthly', { n })
  if (p.sku === 'annual') return t('purchaseAnnual', { n })
  return t('purchaseTopup', { n })
}

/**
 * The delete confirmation: the credits that are lost (the current balance),
 * an active subscription ending with the paid period, refunds by the refund
 * policy, and what the law keeps and for how long.
 */
export function OnyouDeleteConfirm({
  lang,
  embedded = false,
  balanceUnits,
  subscription,
  onOpenRefundPolicy,
  onCancel,
  onConfirm,
}: {
  readonly lang: Lang
  readonly embedded?: boolean
  readonly balanceUnits: number
  readonly subscription: OnyouSubscriptionView
  readonly onOpenRefundPolicy: () => void
  readonly onCancel: () => void
  readonly onConfirm: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const renews = subscription.status === 'active' ? subscription : null
  return (
    <OnyouDialog
      label={t('deleteTitle')}
      closeLabel={t('cancel')}
      className="oy-confirm"
      embedded={embedded}
      onClose={onCancel}
    >
      <h3 className="oy-dialog-title">{t('deleteTitle')}</h3>
      <ul className="oy-confirm-list">
        <li>{t('deleteBalance', { credits: creditsLabel(lang, balanceUnits) })}</li>
        {renews && (
          <li>
            {renews.date !== null
              ? t('deleteSubscription', { date: formatDate(renews.date, lang) })
              : t('deleteSubscriptionNoDate')}
          </li>
        )}
        <li>
          {withSlots(t('deleteRefunds'), {
            policy: (
              <button type="button" className="oy-link" onClick={onOpenRefundPolicy}>
                {t('refundPolicy')}
              </button>
            ),
          })}
        </li>
        <li>{t('deleteRecords')}</li>
        <li>{t('deleteRest')}</li>
      </ul>
      <div className="oy-confirm-actions">
        {/* Cancel first in the DOM: it takes the initial focus */}
        <button type="button" className="oy-btn" onClick={onCancel}>
          {t('cancel')}
        </button>
        <button type="button" className="oy-btn danger-solid" onClick={onConfirm}>
          {t('deleteConfirm')}
        </button>
      </div>
    </OnyouDialog>
  )
}
