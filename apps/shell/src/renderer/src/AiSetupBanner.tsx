import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import {
  LOCAL_AI_SERVERS,
  type AiSettings,
  type LocalAiServer,
} from '@genoffice/ai-provider/browser'
import { useI18n } from './locale'
import { AI_SETUP_STRINGS } from './strings-ai-setup'
import { FREE_AI_STRINGS, withName } from './strings-free-ai'
import { applyFirstRunChoice, detectFirstRun, type Plan } from './first-run-ai'
import { FIRST_RUN_STRINGS } from './strings-first-run'
import { CHAT_HOME_STRINGS } from './strings-chat-home'

export { aiSettingsUsable } from './first-run-ai'

const DISMISS_KEY = 'onyou.aiSetup.dismissed'

/** no plan: local servers with models (one-click) and the free OpenRouter sign-in */
type Offer = { kind: 'plan'; plans: Plan[] } | { kind: 'free'; local: LocalAiServer[] } | null
type FreeState = 'idle' | 'waiting' | 'failed' | 'timeout'

// The connection actions can extend below a short window. Reveal the whole
// card only when it opens, leaving the draft and its keyboard focus intact.
export function revealSetup(el: HTMLDivElement | null): void {
  el?.scrollIntoView?.({ block: 'nearest' })
}

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Shown on Home while no AI model is usable. It offers a running Ollama / LM
 * Studio and the free sign-in, and a button that looks for a signed-in Codex CLI
 * (ChatGPT plan): that program runs only after the press. A found plan is offered in one click; the choice is saved through the
 * normal settings path, never switched silently. Otherwise it points to
 * Settings › AI Model. A working configuration hides it, and once dismissed it
 * looks for nothing.
 */
export function AiSetupBanner({
  onSetUp,
  fallback,
  onDismiss,
}: {
  onSetUp: () => void
  /** An explicit send needs a way to connect even if the quiet banner was dismissed. */
  fallback?: ReactElement | null
  onDismiss?: () => void
}): ReactElement | null {
  const { lang } = useI18n()
  const s = AI_SETUP_STRINGS[lang] ?? AI_SETUP_STRINGS.en
  const f = FREE_AI_STRINGS[lang] ?? FREE_AI_STRINGS.en
  const fr = FIRST_RUN_STRINGS[lang] ?? FIRST_RUN_STRINGS.en
  const [freeState, setFreeState] = useState<FreeState>('idle')
  const [offer, setOffer] = useState<Offer>(null)
  const [settings, setSettings] = useState<AiSettings | null>(null)
  const [hidden, setHidden] = useState(dismissed)
  // the user pressed "find my plan": from then on this banner may run the CLIs
  const [planSearch, setPlanSearch] = useState<'idle' | 'searching' | 'done'>('idle')
  const cliAllowed = useRef(false)
  // starts as one small line under the composer; Connect opens the choices
  const [open, setOpen] = useState(false)
  const hint = (CHAT_HOME_STRINGS[lang] ?? CHAT_HOME_STRINGS.en).needsAi

  const check = useCallback(async () => {
    const found = await detectFirstRun(window.aiOffice, 'no-plan', { cli: cliAllowed.current })
    setSettings(found?.settings ?? null)
    if (!found || found.usable) setOffer(null)
    else if (found.plans.length > 0) setOffer({ kind: 'plan', plans: found.plans })
    else setOffer({ kind: 'free', local: found.local })
  }, [])

  useEffect(() => {
    // dismissed: nothing is shown, so nothing is looked for
    if (hidden) return
    void check()
    const off = window.aiOffice?.onAiSettingsChanged?.(() => void check())
    return () => off?.()
  }, [check, hidden])

  const findPlans = () => {
    cliAllowed.current = true
    setPlanSearch('searching')
    void check()
      .catch(() => undefined)
      .then(() => setPlanSearch('done'))
  }

  if (hidden || !offer) return fallback ?? null

  const pickPlan = (plan: Plan) => {
    if (!settings) return
    const next = applyFirstRunChoice(settings, { kind: 'plan', plan })
    void window.aiOffice.setAiSettings(next).then(check, () => {})
  }
  const pickLocal = (server: LocalAiServer) => {
    if (!settings) return
    const next = applyFirstRunChoice(settings, { kind: 'local', server })
    void window.aiOffice.setAiSettings(next).then(check, () => {})
  }
  const startFree = () => {
    setFreeState('waiting')
    void window.aiOffice
      .signInWithOpenRouter({ useFree: true })
      .then((result) => {
        // success rewrites the settings file; the change broadcast re-runs check()
        if (result.ok) setFreeState('idle')
        else
          setFreeState(
            result.code === 'cancelled' ? 'idle' : result.code === 'timeout' ? 'timeout' : 'failed',
          )
      })
      .catch(() => setFreeState('failed'))
  }
  const plans = offer.kind === 'plan' ? offer.plans : []
  const local = offer.kind === 'free' ? offer.local : []
  const text =
    planSearch === 'searching'
      ? fr.setupChecking
      : freeState === 'waiting'
        ? f.orWaiting
        : freeState === 'failed'
          ? f.orFailed
          : freeState === 'timeout'
            ? f.orTimeout
            : plans.length === 0
              ? local.length > 0
                ? f.localFound
                : planSearch === 'done'
                  ? fr.setupNone
                  : fr.setupAsk
              : s.planFound

  const notNow = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // private profiles: hide for this session only
    }
    setHidden(true)
    onDismiss?.()
  }

  if (!open && !fallback && plans.length === 0 && freeState === 'idle') {
    return (
      <div className="ai-setup ai-setup-compact" role="status">
        <span className="ai-setup-text">{hint}</span>
        <button type="button" className="ai-setup-primary" onClick={() => setOpen(true)}>
          {s.setUp}
        </button>
        <button
          type="button"
          className="ai-setup-dismiss"
          aria-label={s.notNow}
          data-tip={s.notNow}
          onClick={notNow}
        >
          ×
        </button>
      </div>
    )
  }

  return (
    <div className="ai-setup" role="status" ref={revealSetup}>
      <span className="ai-setup-text">{text}</span>
      <span className="ai-setup-actions">
        {plans.length > 0 ? (
          plans.map((plan) => (
            <button
              key={plan.provider}
              type="button"
              className="ai-setup-primary"
              onClick={() => pickPlan(plan)}
            >
              {s.usePlan}
            </button>
          ))
        ) : (
          <>
            {local.map((server) => (
              <button
                key={server.kind}
                type="button"
                className="ai-setup-primary"
                onClick={() => pickLocal(server)}
              >
                {withName(f.useLocal, LOCAL_AI_SERVERS[server.kind].name)}
              </button>
            ))}
            {freeState === 'waiting' ? (
              <button
                type="button"
                className="ai-setup-secondary"
                onClick={() => void window.aiOffice.cancelOpenRouterSignIn?.()}
              >
                {f.orCancel}
              </button>
            ) : (
              <button
                type="button"
                className={local.length > 0 ? 'ai-setup-secondary' : 'ai-setup-primary'}
                onClick={startFree}
              >
                {f.useFree}
              </button>
            )}
            {planSearch !== 'done' && (
              <button
                type="button"
                className="ai-setup-secondary"
                disabled={planSearch === 'searching'}
                onClick={findPlans}
              >
                {fr.findPlans}
              </button>
            )}
          </>
        )}
        <button type="button" className="ai-setup-secondary" onClick={onSetUp}>
          {fr.moreInSettings}
        </button>
        <button type="button" className="ai-setup-secondary" onClick={notNow}>
          {s.notNow}
        </button>
      </span>
    </div>
  )
}
