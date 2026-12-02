import React, { useId } from 'react'
import type { Lang } from '@genoffice/i18n'
import { IconCheck, onyouText } from './shared'

/**
 * First send with no AI connected: the reply area asks once. The message is
 * kept by the caller and sends after one is connected; the card never returns
 * once any AI is connected.
 */
export function OnyouChooseAiCard({
  lang,
  freeCredits,
  onSignIn,
  onConnectOwn,
}: {
  readonly lang: Lang
  /** the sign-up grant, in whole credits (20) */
  readonly freeCredits: number
  readonly onSignIn: () => void
  readonly onConnectOwn: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const titleId = useId()
  return (
    <section className="oy-choose" aria-labelledby={titleId}>
      <h3 id={titleId} className="oy-choose-title">
        {t('chooseTitle')}
      </h3>
      <p className="oy-choose-body">{t('chooseBody')}</p>
      <div className="oy-choose-row">
        <div className="oy-grow">
          <b>{t('serviceName')}</b>
          <small>{t('chooseOnyouDetail', { n: freeCredits })}</small>
        </div>
        <button type="button" className="oy-btn primary sm" onClick={onSignIn}>
          {t('signIn')}
        </button>
      </div>
      <div className="oy-choose-row">
        <div className="oy-grow">
          <b>{t('ownAi')}</b>
          <small>{t('chooseOwnDetail')}</small>
        </div>
        <button type="button" className="oy-btn sm" onClick={onConnectOwn}>
          {t('connect')}
        </button>
      </div>
    </section>
  )
}

/** The status line above the first answer after signing in from the card. */
export function OnyouSignedInNote({
  lang,
  name,
  freeCredits,
}: {
  readonly lang: Lang
  readonly name: string
  readonly freeCredits: number
}): React.JSX.Element {
  return (
    <div className="oy-note" role="status">
      <span className="oy-note-ok">
        <IconCheck />
      </span>
      {onyouText(lang)('signedInNote', { name, n: freeCredits })}
    </div>
  )
}
