// Settings › AI Model: connect a ChatGPT or Google AI plan without a terminal. Browser
// sign-in, sign out and the test all run in the main
// process (main/ai-subscription); this card names the provider and shows the
// state the tool itself reports. Built like OpenRouterSignIn in
// FreeAiSettings.tsx: one settings row, a status line and set-btn actions.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import type {
  SubscriptionFailure,
  SubscriptionProvider,
  SubscriptionStatus,
} from '../../shared/ai-subscription-api'
import { useI18n } from './locale'
import {
  SUBSCRIPTION_STRINGS,
  withPlaceholders,
  type SubscriptionStrings,
} from './strings-subscription'

const BRAND: Record<SubscriptionProvider, string> = { codex: 'ChatGPT', antigravity: 'Google' }

/** `connect`: started here, no stage yet; `elsewhere`: a job this card did not start */
type Busy = null | 'connect' | 'elsewhere' | 'browser' | 'logout' | 'test'
type Note = null | SubscriptionFailure | 'signOutFailed' | 'testOk' | 'testFailed' | 'codexPage'

/** The status line for a state, a running job or the last outcome. */
export function subscriptionMessage(
  s: SubscriptionStrings,
  provider: SubscriptionProvider,
  status: SubscriptionStatus | null,
  busy: Busy,
  note: Note,
): string {
  const name = BRAND[provider]
  if (busy === 'connect') return s.checking
  if (busy === 'browser' || busy === 'elsewhere') return s.waiting
  if (busy === 'test') return s.testing
  if (note === 'testOk') return s.testOk
  if (note === 'testFailed') return s.testFailed
  if (note === 'signOutFailed') return s.signOutFailed
  if (note === 'sign-in-failed' || note === 'failed') return s.signInFailed
  const google = provider === 'antigravity'
  if (note === 'codexPage' || note === 'missing') {
    return google ? s.antigravityPageOpened : s.codexPageOpened
  }
  if (!status) return s.checking
  switch (status.state) {
    case 'missing':
      return google ? s.missingAntigravity : s.missingCodex
    case 'signed-out':
      return withPlaceholders(s.signedOut, { name })
    case 'metered':
      return google ? s.meteredGoogle : withPlaceholders(s.metered, { name })
    case 'error':
      return s.error
    case 'connected': {
      const account = [status.email, status.plan].filter(Boolean).join(' · ')
      return account ? withPlaceholders(s.connectedAs, { account }) : s.connected
    }
  }
}

export function SubscriptionCard({
  provider,
  label,
  onSignInChange,
  onStatus,
}: {
  provider: SubscriptionProvider
  /** the provider's name as the settings catalog shows it */
  label: string
  /** after sign-in or sign-out: refresh model lists (the provider choice is left to Save) */
  onSignInChange?: () => void
  /** every status the tool reports (a connected plan may carry its live model list) */
  onStatus?: (status: SubscriptionStatus) => void
}): ReactElement {
  const { lang } = useI18n()
  const s = SUBSCRIPTION_STRINGS[lang] ?? SUBSCRIPTION_STRINGS.en
  const api = window.aiOffice
  const [status, setStatus] = useState<SubscriptionStatus | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [note, setNote] = useState<Note>(null)
  const changed = useRef(onSignInChange)
  changed.current = onSignInChange
  const reported = useRef(onStatus)
  reported.current = onStatus

  const refresh = useCallback(() => {
    setStatus(null)
    void api
      .subscriptionStatus(provider)
      .catch((): SubscriptionStatus => ({ state: 'error' }))
      .then((next) => {
        setStatus(next)
        reported.current?.(next)
      })
  }, [api, provider])

  useEffect(() => {
    setNote(null)
    setBusy(null)
    refresh()
  }, [refresh])

  useEffect(
    () =>
      api.onSubscriptionEvent((event) => {
        if (event.provider !== provider) return
        if (event.stage !== 'done') {
          setBusy(event.stage)
          return
        }
        // a job this card did not start (Settings was reopened) ended
        setBusy((current) => (current === 'elsewhere' ? null : current))
        refresh()
      }),
    [api, provider, refresh],
  )

  const connect = () => {
    setNote(null)
    setBusy('connect')
    void api
      .connectSubscription(provider)
      .then((result) => {
        if (result.ok) changed.current?.()
        else if (result.code === 'busy') return 'elsewhere' as const
        else if (result.code !== 'cancelled') setNote(result.code)
        return null
      })
      .catch(() => {
        setNote('failed')
        return null
      })
      .then((next) => {
        setBusy(next)
        if (!next) refresh()
      })
  }
  const signOut = () => {
    setNote(null)
    setBusy('logout')
    void api
      .subscriptionAction(provider, 'logout')
      .then((result) => {
        if (result.ok) changed.current?.()
        else setNote('signOutFailed')
      })
      .catch(() => setNote('signOutFailed'))
      .finally(() => {
        setBusy(null)
        refresh()
      })
  }
  const test = () => {
    setNote(null)
    setBusy('test')
    void api
      .testSubscription(provider)
      .then((result) => setNote(result.ok ? 'testOk' : 'testFailed'))
      .catch(() => setNote('testFailed'))
      .finally(() => setBusy(null))
  }

  const state = status?.state
  const signingIn = busy === 'connect' || busy === 'elsewhere' || busy === 'browser'
  return (
    <div className="set-field" data-subscription={provider}>
      <div className="set-field-text">
        <div className="set-field-stack">
          <div className="set-field-label">{label}</div>
          <div className="set-field-desc" role="status">
            {subscriptionMessage(s, provider, status, busy, note)}
          </div>
        </div>
      </div>
      <div className="set-ai-endpoint-row">
        {signingIn ? (
          <>
            {/* agy opens Google's sign-in itself and hands the app no URL to reopen */}
            {busy === 'browser' && provider !== 'antigravity' && (
              <button
                className="set-btn"
                type="button"
                onClick={() => void api.subscriptionAction(provider, 'browser')}
              >
                {s.openBrowser}
              </button>
            )}
            <button
              className="set-btn"
              type="button"
              onClick={() => void api.subscriptionAction(provider, 'cancel')}
            >
              {s.cancel}
            </button>
          </>
        ) : (
          <>
            {state === 'missing' && (
              <button className="set-btn" type="button" disabled={busy !== null} onClick={connect}>
                {s.install}
              </button>
            )}
            {(state === 'signed-out' || state === 'error') && (
              <button className="set-btn" type="button" disabled={busy !== null} onClick={connect}>
                {s.signIn}
              </button>
            )}
            {state === 'connected' && (
              <button className="set-btn" type="button" disabled={busy !== null} onClick={test}>
                {s.test}
              </button>
            )}
            {(state === 'connected' || state === 'metered') && (
              <button className="set-btn" type="button" disabled={busy !== null} onClick={signOut}>
                {s.signOut}
              </button>
            )}
            {(state === 'missing' || state === 'error') && (
              <button
                className="set-btn"
                type="button"
                disabled={busy !== null || status === null}
                onClick={() => {
                  setNote(null)
                  refresh()
                }}
              >
                {s.checkAgain}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
