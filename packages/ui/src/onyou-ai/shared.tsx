import React from 'react'
import type { Lang } from '@genoffice/i18n'
import { onyouT, type OnyouAiStringKey } from './strings-onyou-ai'
import {
  formatCredits,
  initialsOf,
  UNITS_PER_CREDIT,
  type OnyouDocKind,
  type OnyouViewTier,
} from './view-model'

type Params = Record<string, string | number>

/** Translator bound to one language; cheap to rebuild every render (never a hook dependency). */
export function onyouText(lang: Lang) {
  return (key: OnyouAiStringKey, params?: Params) => onyouT(lang, key, params)
}

/** "1.2 credits" / "1 credit" */
export function creditsLabel(lang: Lang, units: number): string {
  const n = formatCredits(units, lang)
  return onyouT(lang, units === UNITS_PER_CREDIT ? 'creditsOne' : 'credits', { n })
}

export function tierName(lang: Lang, tier: OnyouViewTier): string {
  const key = (
    { auto: 'tierAuto', fast: 'tierFast', balanced: 'tierBalanced', best: 'tierBest' } as const
  )[tier]
  return onyouT(lang, key)
}

/**
 * Renders a translated sentence whose {name} placeholders become elements,
 * so a link can sit inside the sentence in every language.
 */
export function withSlots(text: string, slots: Record<string, React.ReactNode>): React.ReactNode[] {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    return name && name in slots ? (
      <React.Fragment key={i}>{slots[name]}</React.Fragment>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  })
}

export function OnyouAvatar({
  name,
  email,
  size = 'md',
}: {
  readonly name: string
  readonly email?: string
  readonly size?: 'sm' | 'md' | 'lg'
}): React.JSX.Element {
  return (
    <span className={`oy-avatar oy-avatar-${size}`} aria-hidden="true">
      {initialsOf(name, email)}
    </span>
  )
}

export function IconCheck(): React.JSX.Element {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2.5 6.5 5 9l4.5-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconClose(): React.JSX.Element {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M2 2l10 10M12 2L2 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Opens outside the app (browser). */
export function IconExternal(): React.JSX.Element {
  return (
    <svg className="oy-ext" width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4.5 2.5h5v5M9.3 2.7 3 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconChevron({ open }: { readonly open?: boolean }): React.JSX.Element {
  return (
    <svg
      className={open ? 'oy-chev open' : 'oy-chev'}
      width="10"
      height="10"
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      <path
        d="M3 4.5 6 7.5l3-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function IconMic(): React.JSX.Element {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="6" y="2" width="4" height="7.5" rx="2" />
      <path d="M3.8 7.8a4.2 4.2 0 0 0 8.4 0M8 12v2" />
    </svg>
  )
}

export function DocIcon({ kind }: { readonly kind: OnyouDocKind }): React.JSX.Element {
  if (kind === 'sheet') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" />
        <path d="M2.5 6.2h11M2.5 9.8h11M6.4 2.5v11" />
      </svg>
    )
  }
  if (kind === 'slides') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="12" height="8.5" rx="1.2" />
        <path d="M8 11.5V14M5.5 14h5" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 1.8h5.2L12.5 5v9.2H4z" />
      <path d="M9 1.8V5.2h3.4M6 8.2h4.5M6 10.6h4.5" strokeLinecap="round" />
    </svg>
  )
}
