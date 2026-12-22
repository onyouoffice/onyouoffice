import React, { useId } from 'react'
import type { Lang } from '@genoffice/i18n'
import { onyouText } from './shared'

/**
 * Shown above the composer when the user has not agreed to the services Onyou
 * sends requests to, or the list changed since: the current list, and the
 * agreement that sends the waiting message.
 */
export function OnyouConsentCard({
  lang,
  processors,
  busy = false,
  failed = false,
  onAgree,
  onCancel,
}: {
  readonly lang: Lang
  readonly processors: readonly { readonly name: string; readonly region: string }[]
  readonly busy?: boolean
  /** the agreement could not be recorded; the user may try again */
  readonly failed?: boolean
  readonly onAgree: () => void
  readonly onCancel: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const titleId = useId()
  return (
    <section className="oy-choose" aria-labelledby={titleId}>
      <h3 id={titleId} className="oy-choose-title">
        {t('consentTitle')}
      </h3>
      <p className="oy-choose-body">{t('consentBody')}</p>
      {processors.map(({ name, region }) => (
        <div key={name + region} className="oy-choose-row">
          <div className="oy-grow">
            <b>{name}</b>
            <small>{regionName(lang, region)}</small>
          </div>
        </div>
      ))}
      {failed && (
        <p className="oy-error" role="alert">
          {t('noticeUnreachable')}
        </p>
      )}
      <div className="oy-estimate-actions">
        <button type="button" className="oy-btn sm" onClick={onCancel}>
          {t('cancel')}
        </button>
        <button type="button" className="oy-btn primary sm" disabled={busy} onClick={onAgree}>
          {t('consentAgree')}
        </button>
      </div>
    </section>
  )
}

/**
 * The relay names a region as US, EU, global or undisclosed; anything else
 * shows as it is. Electron's language data has no name for the world (it
 * returns the code 001), so that one is our own string.
 */
function regionName(lang: Lang, region: string): string {
  if (region === 'global') return onyouText(lang)('regionWorldwide')
  if (region === 'undisclosed') return onyouText(lang)('regionUndisclosed')
  if (!/^[A-Z]{2}$/.test(region)) return region
  return new Intl.DisplayNames(lang, { type: 'region' }).of(region) ?? region
}
