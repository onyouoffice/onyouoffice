import React from 'react'
import type { Lang } from '@genoffice/i18n'
import { creditsLabel, IconCheck, OnyouAvatar, onyouText } from './shared'
import {
  PICKER_TIERS,
  tierCreditsHint,
  UNITS_PER_CREDIT,
  type OnyouAccountView,
  type OnyouViewTier,
} from './view-model'

const TIER_DETAIL = {
  fast: 'tierFastDetail',
  balanced: 'tierBalancedDetail',
  best: 'tierBestDetail',
} as const
const TIER_NAME = { fast: 'tierFast', balanced: 'tierBalanced', best: 'tierBest' } as const

/**
 * The Onyou AI section at the top of the model picker. Signed out: nothing is
 * checked, the tiers are shown dimmed and a sign-in row leads. Signed in: the
 * balance sits in the section header (the only place outside receipts) and an
 * account row ends the section.
 */
export function OnyouPickerSection({
  lang,
  signedIn,
  account,
  balanceUnits,
  selectedTier,
  freeCredits,
  tierCredits,
  onPickTier,
  onSignIn,
  onAddCredits,
  onAccount,
}: {
  readonly lang: Lang
  readonly signedIn: boolean
  /** null until the account details are known; the row still offers Add credits */
  readonly account: OnyouAccountView | null
  readonly balanceUnits: number | null
  /** the active Onyou AI tier, or null while another AI is selected */
  readonly selectedTier: OnyouViewTier | null
  readonly freeCredits: number
  /** the relay's typical credits per task by tier; the static hints fill the gaps */
  readonly tierCredits?: Partial<Record<OnyouViewTier, number>> | null
  readonly onPickTier: (tier: OnyouViewTier) => void
  readonly onSignIn: () => void
  /** absent while purchases are closed: the entry is hidden */
  readonly onAddCredits?: (() => void) | undefined
  readonly onAccount: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const credits = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 })
  return (
    <div className="oy-pick-section" role="group" aria-label={t('serviceName')}>
      <div className="oy-pick-head">
        <span>{t('serviceName')}</span>
        {signedIn && balanceUnits !== null && (
          <span className="oy-pick-balance">{creditsLabel(lang, balanceUnits)}</span>
        )}
      </div>
      {!signedIn && (
        <div className="oy-pick-cta">
          <div className="oy-grow">
            <b>{t('signInToUse')}</b>
            <small>{t('freeToStart', { n: freeCredits })}</small>
          </div>
          <button type="button" className="oy-btn primary sm" onClick={onSignIn}>
            {t('signIn')}
          </button>
        </div>
      )}
      {PICKER_TIERS.map((tier) => {
        const selected = signedIn && selectedTier === tier
        const cost = tierCreditsHint(tier, tierCredits)
        const mayNotFit =
          signedIn && balanceUnits !== null && balanceUnits < cost * UNITS_PER_CREDIT
        return (
          <button
            key={tier}
            type="button"
            role="option"
            aria-selected={selected}
            aria-disabled={!signedIn}
            className={`oy-pick-item${selected ? ' selected' : ''}${signedIn ? '' : ' dim'}`}
            onClick={() => (signedIn ? onPickTier(tier) : onSignIn())}
          >
            <span className="oy-pick-check">{selected && <IconCheck />}</span>
            <span className="oy-grow">
              <b>{t(TIER_NAME[tier])}</b>
              <small>
                {t(TIER_DETAIL[tier])} · {t('tierCost', { n: credits.format(cost) })}
              </small>
              {mayNotFit && <small>{t('estimateMayNotFit')}</small>}
            </span>
          </button>
        )
      })}
      {signedIn && (
        <div className="oy-pick-account">
          {account ? (
            <>
              <OnyouAvatar name={account.name} email={account.email} size="sm" />
              <span className="oy-grow oy-ellipsis">
                {account.name ||
                  account.email ||
                  t(account.method === 'apple' ? 'methodApple' : 'methodGoogle')}
              </span>
            </>
          ) : (
            <span className="oy-grow" />
          )}
          {onAddCredits && (
            <button type="button" className="oy-link" onClick={onAddCredits}>
              {t('addCredits')}
            </button>
          )}
          <button type="button" className="oy-link" onClick={onAccount}>
            {t('account')}
          </button>
        </div>
      )}
    </div>
  )
}

export interface OnyouOwnAiRow {
  id: string
  title: string
  detail: string
  selected?: boolean
  onPick: () => void
}

/**
 * "Your own AI": accounts and models the user connected, as ordinary rows
 * (or the picker's existing provider groups as children), then "More
 * options…" for keys and other providers in Settings.
 */
export function OnyouOwnAiSection({
  lang,
  rows = [],
  children,
  onMoreOptions,
}: {
  readonly lang: Lang
  readonly rows?: readonly OnyouOwnAiRow[]
  readonly children?: React.ReactNode
  readonly onMoreOptions?: (() => void) | undefined
}): React.JSX.Element {
  const t = onyouText(lang)
  return (
    <div className="oy-pick-section oy-pick-own" role="group" aria-label={t('ownAi')}>
      <div className="oy-pick-head">
        <span>{t('ownAi')}</span>
      </div>
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          role="option"
          aria-selected={Boolean(row.selected)}
          className={`oy-pick-item${row.selected ? ' selected' : ''}`}
          onClick={row.onPick}
        >
          <span className="oy-pick-check">{row.selected && <IconCheck />}</span>
          <span className="oy-grow">
            <b>{row.title}</b>
            <small>{row.detail}</small>
          </span>
        </button>
      ))}
      {children}
      {onMoreOptions && (
        <button type="button" className="oy-pick-item oy-pick-more" onClick={onMoreOptions}>
          <span className="oy-pick-check" />
          <span className="oy-grow">
            <span className="oy-pick-more-title">{t('moreOptions')}</span>
            <small>{t('moreOptionsDetail')}</small>
          </span>
        </button>
      )}
    </div>
  )
}

/** Quick rows for "Your own AI" with nothing connected yet (preview and first run). */
export function onyouDefaultOwnRows(
  lang: Lang,
  actions: { onAccount: () => void; onLocal: () => void },
): OnyouOwnAiRow[] {
  const t = onyouText(lang)
  return [
    {
      id: 'account',
      title: t('ownAccount'),
      detail: t('ownAccountDetail'),
      onPick: actions.onAccount,
    },
    { id: 'local', title: t('ownLocal'), detail: t('ownLocalDetail'), onPick: actions.onLocal },
  ]
}
