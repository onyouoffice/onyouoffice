import { useEffect, useId, useMemo, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { AiMark } from './AiMark'
import { COMPANION_ENABLED } from './features'
import { useAiPanelPrefs } from './ai-panel-prefs-store'
import { COMPANION_ART } from './companion-art'
import { companionDisplayName, type CompanionId, type CompanionPrefs } from './companion-prefs'
import type { CompanionState } from './companion-state'
import { COMPANION_LABELS, companionText } from './strings-companion'
import './companion.css'

/** The art has no separate error drawing: an error shows the thinking pose */
function poseFor(state: CompanionState): Exclude<CompanionState, 'error'> {
  return state === 'error' ? 'thinking' : state
}

function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() =>
    typeof document === 'undefined' ? false : document.hidden,
  )
  useEffect(() => {
    const onChange = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return hidden
}

export interface CompanionProps {
  readonly character: CompanionId
  readonly state: CompanionState
  /** rendered width and height in px */
  readonly size?: number
  /** still: the pose changes without motion */
  readonly still?: boolean
  readonly className?: string
}

/**
 * One companion character drawn as inline SVG. The pose is a class on the root
 * (`s-idle`, `s-thinking`, …); all motion is CSS, paused while the document is
 * hidden and dropped under prefers-reduced-motion. Decorative: the panel's own
 * status text says what is happening, so the art is hidden from assistive tech.
 */
export function Companion({ character, state, size = 60, still, className }: CompanionProps) {
  const rawId = useId()
  const suffix = rawId.replace(/[^a-zA-Z0-9]/g, '')
  const hidden = useDocumentHidden()
  const markup = useMemo(() => {
    const art = COMPANION_ART[character]
    return `<defs>${art.defs}</defs>${art.rig}`.replaceAll('__ID__', `-${suffix}`)
  }, [character, suffix])
  const classes = [
    'companion-art',
    'oc',
    `oc-${character}`,
    `s-${poseFor(state)}`,
    still ? 'oc-still' : '',
    hidden ? 'oc-paused' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <svg
      className={classes}
      viewBox="-10 -10 220 220"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

/**
 * The user's companion choice, read from the shared AI panel preferences. With
 * the companions off in this build (COMPANION_ENABLED) it always reads as
 * hidden, so every companion slot falls back to the plain mark or nothing.
 */
export function useCompanionPrefs(): CompanionPrefs {
  const companion = useAiPanelPrefs().companion
  return useMemo(
    () => (COMPANION_ENABLED ? companion : { ...companion, motion: 'hidden' as const }),
    [companion],
  )
}

/**
 * AI panel title: the still companion, its name and a small "AI" tag. With the
 * companion hidden it falls back to the neutral mark and the panel's own title.
 */
export function CompanionPanelTitle({
  title,
  markSize = 22,
}: {
  readonly title: string
  readonly markSize?: number
}) {
  const prefs = useCompanionPrefs()
  if (prefs.motion === 'hidden') {
    return (
      <>
        <AiMark size={markSize} />
        {title}
      </>
    )
  }
  return (
    <span className="companion-title" title={title}>
      <Companion character={prefs.id} state="idle" size={26} still />
      <span className="companion-title-name">{companionDisplayName(prefs)}</span>
      <span className="companion-ai-tag">AI</span>
    </span>
  )
}

/** Empty AI panel: the large companion and a one-line greeting above the app's copy */
export function CompanionGreeting({ lang }: { readonly lang: Lang }) {
  const prefs = useCompanionPrefs()
  if (prefs.motion === 'hidden') return null
  return (
    <div className="companion-greeting">
      <Companion character={prefs.id} state="idle" size={112} still={prefs.motion === 'still'} />
      <div className="companion-greeting-line">
        {companionText(COMPANION_LABELS[lang].greeting, companionDisplayName(prefs))}
      </div>
    </div>
  )
}

/** Small companion slot right above the composer, showing the run state */
export function CompanionPerch({
  state,
  standalone = false,
}: {
  readonly state: CompanionState
  /** placed outside `.ai-composer` (panels that swap the composer for confirm cards) */
  readonly standalone?: boolean
}) {
  const prefs = useCompanionPrefs()
  if (prefs.motion === 'hidden') return null
  return (
    <div
      className={`companion-perch${standalone ? ' companion-perch-standalone' : ''}`}
      aria-hidden="true"
    >
      <Companion character={prefs.id} state={state} size={56} still={prefs.motion === 'still'} />
    </div>
  )
}
