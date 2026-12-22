import React from 'react'
import type { Lang } from '@genoffice/i18n'
import { onyouText, tierName } from './shared'
import {
  formatCredits,
  formatWholeCredits,
  onyouEstimateKind,
  type OnyouEstimateView,
  type OnyouViewTier,
} from './view-model'

/**
 * Shown above the composer before a large run: the estimate reaches 10
 * credits, exceeds a quarter of the balance, or may not fit it (always, with
 * the way out first). Renders nothing for an ordinary run.
 */
export function OnyouEstimateCard({
  lang,
  estimate,
  onRun,
  onUseTier,
  onAddCredits,
}: {
  readonly lang: Lang
  readonly estimate: OnyouEstimateView
  /** run as asked, with the chosen tier */
  readonly onRun: () => void
  /** switch to the cheaper tier and run */
  readonly onUseTier: (tier: OnyouViewTier) => void
  /** absent while purchases are closed: the run is offered instead */
  readonly onAddCredits?: (() => void) | undefined
}): React.JSX.Element | null {
  const kind = onyouEstimateKind(estimate)
  if (kind === 'none') return null
  const t = onyouText(lang)
  const tier = tierName(lang, estimate.tier)
  const low = formatWholeCredits(estimate.lowUnits, lang)
  const high = formatWholeCredits(estimate.highUnits, lang)
  const have = t('estimateHave', { n: formatCredits(estimate.balanceUnits, lang) })
  const alt = estimate.alternative
  const altText = alt
    ? t('estimateAlt', { tier: tierName(lang, alt.tier), n: formatCredits(alt.units, lang) })
    : ''
  const mayNotFit = kind === 'mayNotFit'
  const lead = mayNotFit
    ? t('estimateRange', { low, high, tier })
    : estimate.pages
      ? t('estimateOn', { tier, pages: estimate.pages })
      : ''

  return (
    <section className={`oy-estimate${mayNotFit ? ' warn' : ''}`} aria-live="polite">
      <b className="oy-estimate-title">
        {mayNotFit ? t('estimateMayNotFit') : t('estimateLarge', { low, high })}
      </b>
      <p className="oy-estimate-body">{[lead, have, altText].filter(Boolean).join(' ')}</p>
      <div className="oy-estimate-actions">
        {mayNotFit && onAddCredits ? (
          <>
            <button type="button" className="oy-btn sm" onClick={onAddCredits}>
              {t('addCredits')}
            </button>
            {alt && (
              <button
                type="button"
                className="oy-btn primary sm"
                onClick={() => onUseTier(alt.tier)}
              >
                {t('useTier', { tier: tierName(lang, alt.tier) })}
              </button>
            )}
          </>
        ) : (
          <>
            {alt && (
              <button type="button" className="oy-btn sm" onClick={() => onUseTier(alt.tier)}>
                {t('useTier', { tier: tierName(lang, alt.tier) })}
              </button>
            )}
            <button type="button" className="oy-btn primary sm" onClick={onRun}>
              {t('runWith', { tier })}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
