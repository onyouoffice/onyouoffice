import React from 'react'
import type { Lang } from '@genoffice/i18n'
import { DocIcon, IconCheck, onyouText } from './shared'
import { formatCredits, type OnyouStoppedDocView } from './view-model'

const UPDATE_KEY = {
  document: 'updateDocument',
  sheet: 'updateSheet',
  slides: 'updateSlides',
  file: 'updateFile',
} as const

/**
 * A document a multi-document turn did not start for lack of credits. Only
 * the finished documents were charged. Before a top-up it says what the work
 * needs and offers Add credits; after one it offers the retry for this
 * document only, which runs on a click and never by itself.
 */
export function OnyouStoppedDocCard({
  lang,
  doc,
  onAddCredits,
  onRetry,
}: {
  readonly lang: Lang
  readonly doc: OnyouStoppedDocView
  /** absent while purchases are closed: the entry is hidden */
  readonly onAddCredits?: (() => void) | undefined
  readonly onRetry: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const n = formatCredits(doc.neededUnits, lang)
  const ready = doc.state === 'ready'
  return (
    <div className={`oy-doc-card ${ready ? 'ready' : 'stopped'}`}>
      <span className="oy-doc-icon">
        <DocIcon kind={doc.kind} />
      </span>
      <div className="oy-grow oy-doc-text">
        <b className="oy-ellipsis">{doc.name}</b>
        <small>{ready ? t('readyAbout', { n }) : t('notStarted', { n })}</small>
      </div>
      {(ready || onAddCredits) && (
        <button
          type="button"
          className="oy-btn primary sm"
          onClick={ready ? onRetry : onAddCredits}
        >
          {ready ? t(UPDATE_KEY[doc.kind]) : t('addCredits')}
        </button>
      )}
    </div>
  )
}

/** "600 credits added · 600.3 left", after a top-up lands. */
export function OnyouCreditsAddedNote({
  lang,
  addedUnits,
  balanceUnits,
}: {
  readonly lang: Lang
  readonly addedUnits: number
  readonly balanceUnits: number
}): React.JSX.Element {
  return (
    <div className="oy-note" role="status">
      <span className="oy-note-ok">
        <IconCheck />
      </span>
      {onyouText(lang)('creditsAdded', {
        n: formatCredits(addedUnits, lang),
        left: formatCredits(balanceUnits, lang),
      })}
    </div>
  )
}
