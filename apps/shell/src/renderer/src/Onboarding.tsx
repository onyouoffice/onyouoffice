import { useEffect, useRef, useState } from 'react'
import appIcon from './assets/app-icon.png'
import { useI18n } from './locale'
import type { StringKey } from './locale'
import { COMPANION_LABELS } from '@genoffice/ui'
import { COMPANION_ENABLED } from '@genoffice/ui/features'
import { CompanionChoices, CompanionNameInput, useShellCompanion } from './CompanionPicker'
import { LOCAL_AI_SERVERS } from '@genoffice/ai-provider/browser'
import {
  applyFirstRunChoice,
  detectFirstRun,
  firstRunChoices,
  type FirstRunChoice,
  type FirstRunDetection,
} from './first-run-ai'
import { FIRST_RUN_STRINGS } from './strings-first-run'
import { FREE_AI_STRINGS } from './strings-free-ai'
import { CHAT_HOME_STRINGS } from './strings-chat-home'
import { FileBadge } from './file-badge'
import './onboarding.css'

interface OnboardingProps {
  /** persists completion; analytics remains enabled unless opted out in Settings */
  onDone: () => Promise<boolean>
}

interface Slide {
  titleKey: StringKey
  /** 18px dark line right under the title */
  subtitleKey: StringKey
  bodyKey?: StringKey
  showStar?: boolean
  art: 'logo' | 'gift' | 'check' | 'none'
  /** Onyou copy from strings-first-run instead of the upstream keys */
  own?: 'welcome' | 'start'
}

/** 'companion' is the "Pick your companion" step; its copy lives with the companion strings */
const ALL_SLIDES: readonly (Slide | 'companion')[] = [
  { titleKey: 'onbTitle1', subtitleKey: 'onbSubtitle1', art: 'logo', own: 'welcome' },
  'companion',
  {
    titleKey: 'onbTitle3',
    subtitleKey: 'onbBody3',
    showStar: true,
    art: 'none',
    own: 'start',
  },
]

/** the companion step is skipped while the companions are off (COMPANION_ENABLED) */
const SLIDES: readonly (Slide | 'companion')[] = COMPANION_ENABLED
  ? ALL_SLIDES
  : ALL_SLIDES.filter((s) => s !== 'companion')

/* exact vectors from the design spec:
 * 60px canvas, 4px strokes — same visual mass as the 60px app icon */
function SlideArt({ kind }: { kind: Slide['art'] }) {
  if (kind === 'none') return null
  if (kind === 'logo') {
    return <img className="onb-art onb-art-logo" src={appIcon} alt="" />
  }
  if (kind === 'gift') {
    // hand-drawn gift kept over the spec vector deliberately; 48 canvas at
    // strokeWidth 3.2 renders the same 4px strokes at 60px as the check icon
    return (
      <span className="onb-art onb-art-badge onb-art-gift" aria-hidden="true">
        <svg
          viewBox="0 0 48 48"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="6" y="14" width="36" height="9" rx="2" />
          <path d="M9.5 23v15a4 4 0 0 0 4 4h21a4 4 0 0 0 4-4V23" />
          <path d="M24 14v28" />
          <path d="M24 14c-7 0-10.5-2.6-10.5-6 0-2.5 2-4.5 4.5-4.5 4.2 0 6 5.3 6 10.5Z" />
          <path d="M24 14c7 0 10.5-2.6 10.5-6 0-2.5-2-4.5-4.5-4.5-4.2 0-6 5.3-6 10.5Z" />
        </svg>
      </span>
    )
  }
  return (
    <span className="onb-art onb-art-badge onb-art-check" aria-hidden="true">
      <svg viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="4">
        <path
          d="M29.9883 5.5C43.5194 5.5 54.4883 16.469 54.4883 30C54.4883 43.5311 43.5194 54.5 29.9883 54.5C16.4573 54.5 5.48828 43.5311 5.48828 30C5.48828 16.469 16.4573 5.5 29.9883 5.5Z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.125 33.75L24.7764 40.4014C25.8727 41.4977 27.6924 41.342 28.5865 40.0753L41.875 21.25"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

const slideKey = (s: Slide | 'companion') => (s === 'companion' ? s : s.titleKey)

export function Onboarding({ onDone }: OnboardingProps) {
  const { t, lang } = useI18n()
  const [companion, setCompanion] = useShellCompanion()
  const companionLabels = COMPANION_LABELS[lang]
  const fr = FIRST_RUN_STRINGS[lang] ?? FIRST_RUN_STRINGS.en
  const free = FREE_AI_STRINGS[lang] ?? FREE_AI_STRINGS.en
  const examples = (CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en).suggestions ?? []
  const slideTitle = (s: Slide | 'companion') =>
    s === 'companion'
      ? companionLabels.pickTitle
      : s.own === 'welcome'
        ? fr.welcomeTitle.join(' ')
        : s.own === 'start'
          ? fr.startTitle
          : t(s.titleKey)
  const [index, setIndex] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const slide = SLIDES[index]
  const isLast = index === SLIDES.length - 1
  // undefined while looking; null when there is no settings bridge (nothing to offer)
  const [detection, setDetection] = useState<FirstRunDetection | null | undefined>(undefined)
  const [setupFailed, setSetupFailed] = useState(false)
  // the codex and claude programs run only when the user asks: idle until the button
  const [planSearch, setPlanSearch] = useState<'idle' | 'searching' | 'done'>('idle')
  const [crashAvailable, setCrashAvailable] = useState(false)
  // explicit consent only: the box starts unchecked and Skip keeps whatever the user set
  const [crashConsent, setCrashConsent] = useState(false)
  // OpenRouter sign-in for the free models, as on the Home setup banner
  const [freeState, setFreeState] = useState<'idle' | 'waiting' | 'failed' | 'timeout'>('idle')
  const busy = submitting || freeState === 'waiting'
  const choices = firstRunChoices(detection ?? null)
  const needsSetup = detection === undefined || (detection !== null && !detection.usable)

  // look for local apps while the user reads the first slide (plans: findPlans)
  useEffect(() => {
    let alive = true
    void detectFirstRun(window.aiOffice, 'always')
      .catch(() => null)
      .then((found) => {
        if (alive) setDetection(found)
      })
    void window.aiOffice
      ?.getCrashReports?.()
      .then((state) => {
        if (alive) setCrashAvailable(state.available)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const finish = (before?: () => Promise<void>, after?: () => void) => {
    if (submitting) return
    setSubmitting(true)
    void (async () => {
      if (before) await before()
      if (crashConsent) await window.aiOffice?.setCrashReportsEnabled?.(true).catch(() => false)
      const done = await onDone().catch(() => false)
      if (done) after?.()
    })()
      .catch(() => setSetupFailed(true))
      .finally(() => setSubmitting(false))
  }

  /** the user asked to look for a signed-in ChatGPT or Claude plan */
  const findPlans = () => {
    if (planSearch !== 'idle') return
    setPlanSearch('searching')
    void detectFirstRun(window.aiOffice, 'always', { cli: true })
      .catch(() => null)
      .then((found) => {
        if (found) setDetection(found)
        setPlanSearch('done')
      })
  }

  /** one click: save the choice as the active model and close onboarding */
  const choose = (choice: FirstRunChoice) => {
    if (!detection) return
    setSetupFailed(false)
    finish(() => window.aiOffice.setAiSettings(applyFirstRunChoice(detection.settings, choice)))
  }

  /** sign in with OpenRouter and use its free models; success rewrites the settings */
  const startFree = () => {
    if (busy) return
    setSetupFailed(false)
    setFreeState('waiting')
    void window.aiOffice
      .signInWithOpenRouter({ useFree: true })
      .then((result) => {
        if (result.ok) {
          setFreeState('idle')
          finish()
        } else
          setFreeState(
            result.code === 'cancelled' ? 'idle' : result.code === 'timeout' ? 'timeout' : 'failed',
          )
      })
      .catch(() => setFreeState('failed'))
  }
  const cancelFree = () => void window.aiOffice.cancelOpenRouterSignIn?.().catch(() => undefined)

  const openSettings = () =>
    finish(undefined, () => void window.aiOffice?.openAiModelSettings?.().catch(() => undefined))

  const choiceLabel = (choice: FirstRunChoice) =>
    choice.kind === 'local'
      ? fr.useLocal.replace('{name}', LOCAL_AI_SERVERS[choice.server.kind].name)
      : choice.plan.provider === 'codex'
        ? fr.useChatgpt
        : fr.useClaude

  const next = () => {
    if (isLast) finish()
    else setIndex((current) => current + 1)
  }

  // move focus into the dialog on mount so keyboard users start inside it
  // (the container, not a button, so no focus ring shows on open)
  useEffect(() => {
    cardRef.current?.focus()
  }, [])

  // slide changes can strip focus from the active control (leaving slide 2
  // makes its GenTeam button inert, which blurs it) — pull focus back onto the
  // card so it never drops to body
  useEffect(() => {
    const card = cardRef.current
    const active = document.activeElement
    if (card && (!(active instanceof HTMLElement) || !card.contains(active))) card.focus()
  }, [index])

  // keyboard handling: Escape skips, Enter / ArrowRight advance, ArrowLeft goes
  // back, and Tab is trapped inside the dialog (aria-modal). Enter is ignored
  // when a button is focused so the native click doesn't double-fire.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (freeState === 'waiting') {
        if (event.key === 'Escape') cancelFree()
        if (event.key !== 'Tab') return
      }
      if (event.key === 'Escape') {
        finish()
        return
      }
      if (event.key === 'Tab') {
        const card = cardRef.current
        if (!card) return
        // inactive slides stay mounted (stacked for the height lock) but are
        // inert — their buttons must not enter the tab cycle
        const focusables = Array.from(card.querySelectorAll<HTMLElement>('button, input')).filter(
          (el) => !el.closest('[inert]'),
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement
        // the card itself holds focus on open/slide change; from there, Tab in
        // either direction must land on a dialog control, never behind the modal
        const onButton = active instanceof HTMLElement && focusables.includes(active)
        if (!onButton) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        } else if (event.shiftKey && active === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && active === last) {
          event.preventDefault()
          first.focus()
        }
        return
      }
      if (event.isComposing) return
      // the companion name field keeps its arrow keys; Enter there saves and moves on
      const inField = event.target instanceof HTMLInputElement
      if (inField && event.key !== 'Enter') return
      const buttonFocused =
        event.target instanceof HTMLElement && event.target.closest('button') !== null
      if ((event.key === 'Enter' && !buttonFocused) || event.key === 'ArrowRight') next()
      if (event.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className="onb-overlay" role="dialog" aria-modal="true" aria-label={slideTitle(slide)}>
      <div className="onb-card" ref={cardRef} tabIndex={-1}>
        {/* all slides stay mounted, stacked in one grid cell: the card locks to
            the tallest slide's height for the language, so the footer and its
            buttons never move between steps. Inactive slides are inert. */}
        <div className="onb-stage">
          {SLIDES.map((s, i) =>
            s === 'companion' ? (
              <div
                className={`onb-slide onb-slide-companion${i === index ? ' active' : ''}`}
                key={s}
                inert={i !== index}
              >
                <h2 className="onb-title">{companionLabels.pickTitle}</h2>
                <p className="onb-subtitle">{companionLabels.pickSubtitle}</p>
                <CompanionChoices
                  lang={lang}
                  value={companion.id}
                  still={i !== index}
                  onPick={(id) => setCompanion({ ...companion, id })}
                />
                <label className="onb-companion-name">
                  {companionLabels.nameLabel}
                  <CompanionNameInput
                    prefs={companion}
                    onCommit={(name) => setCompanion({ ...companion, name })}
                  />
                </label>
              </div>
            ) : (
              <div
                className={`onb-slide${i === index ? ' active' : ''}`}
                key={s.titleKey}
                inert={i !== index}
              >
                <SlideArt kind={s.art} />
                {s.own === 'welcome' ? (
                  <h2 className="onb-title onb-title-slogan">
                    <span>{fr.welcomeTitle[0]}</span>{' '}
                    <span className="onb-title-accent">{fr.welcomeTitle[1]}</span>
                  </h2>
                ) : (
                  <h2 className="onb-title">{s.own === 'start' ? fr.startTitle : t(s.titleKey)}</h2>
                )}
                <p className="onb-subtitle">
                  {s.own === 'welcome'
                    ? fr.welcomeSubtitle
                    : s.own === 'start'
                      ? fr.startSubtitle
                      : t(s.subtitleKey)}
                </p>
                {s.bodyKey && <p className="onb-body">{t(s.bodyKey)}</p>}
                {s.own === 'welcome' && examples.length > 0 && (
                  <div className="onb-examples">
                    <p className="onb-examples-label">{fr.welcomeExamples}</p>
                    <ul className="onb-example-list">
                      {examples.map((example) => (
                        <li key={example.label} className="onb-example">
                          <FileBadge ext={example.ext} size={16} />
                          {example.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {i === SLIDES.length - 1 && needsSetup && (
                  <div
                    className="onb-setup"
                    aria-busy={
                      detection === undefined ||
                      planSearch === 'searching' ||
                      freeState === 'waiting'
                    }
                  >
                    <p className="onb-setup-lead" role="status">
                      {freeState === 'waiting'
                        ? free.orWaiting
                        : freeState === 'failed'
                          ? free.orFailed
                          : freeState === 'timeout'
                            ? free.orTimeout
                            : setupFailed
                              ? fr.setupFailed
                              : detection === undefined || planSearch === 'searching'
                                ? fr.setupChecking
                                : choices.length > 0
                                  ? fr.setupLead
                                  : planSearch === 'idle'
                                    ? fr.setupAsk
                                    : fr.setupNone}
                    </p>
                    <div className="onb-setup-actions">
                      {choices.map((choice, n) => (
                        <button
                          key={choice.kind === 'plan' ? choice.plan.provider : choice.server.kind}
                          type="button"
                          className={`onb-choice${n === 0 ? ' onb-choice-primary' : ''}`}
                          disabled={busy}
                          onClick={() => choose(choice)}
                        >
                          {choiceLabel(choice)}
                        </button>
                      ))}
                      {freeState === 'waiting' ? (
                        <button type="button" className="onb-choice" onClick={cancelFree}>
                          {free.orCancel}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`onb-choice${choices.length === 0 ? ' onb-choice-primary' : ''}`}
                          disabled={busy}
                          onClick={startFree}
                        >
                          {free.useFree}
                        </button>
                      )}
                      {detection && planSearch !== 'done' && (
                        <button
                          type="button"
                          className="onb-choice"
                          disabled={busy || planSearch === 'searching'}
                          onClick={findPlans}
                        >
                          {fr.findPlans}
                        </button>
                      )}
                      <button
                        type="button"
                        className="onb-choice"
                        disabled={busy}
                        onClick={() => finish()}
                      >
                        {fr.setUpLater}
                      </button>
                      <button
                        type="button"
                        className="onb-setup-link"
                        disabled={busy}
                        onClick={openSettings}
                      >
                        {fr.moreInSettings}
                      </button>
                    </div>
                  </div>
                )}
                {i === SLIDES.length - 1 && crashAvailable && (
                  <label className="onb-crash">
                    <input
                      type="checkbox"
                      checked={crashConsent}
                      onChange={(event) => setCrashConsent(event.target.checked)}
                    />
                    <span className="onb-crash-copy">
                      <span className="onb-crash-title">{fr.crashTitle}</span>
                      <span className="onb-crash-desc">{fr.crashShort}</span>
                    </span>
                  </label>
                )}
                {s.showStar && !needsSetup && (
                  <div className="onb-star">
                    <p className="onb-star-hint">{t('onbStarHint')}</p>
                    <button
                      className="onb-star-btn"
                      onClick={() => void window.aiOffice.openGitHubRepo()}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" />
                      </svg>
                      {t('starOnGitHub')}
                    </button>
                  </div>
                )}
              </div>
            ),
          )}
        </div>

        <div className="onb-footer">
          <div className="onb-dots">
            {SLIDES.map((s, i) => (
              <button
                key={slideKey(s)}
                className={`onb-dot${i === index ? ' active' : ''}`}
                aria-label={t('onbStepAria', { n: i + 1, total: SLIDES.length })}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="onb-nav">
            <button className="onb-skip" disabled={busy} onClick={() => finish()}>
              {t('onbSkip')}
            </button>
            {index > 0 && (
              <button className="onb-back" disabled={busy} onClick={() => setIndex(index - 1)}>
                {t('onbBack')}
              </button>
            )}
            <button className="onb-next" disabled={busy} onClick={next}>
              {isLast ? t('onbStart') : t('onbNext')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
