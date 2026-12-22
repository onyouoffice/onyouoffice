import React, { useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import { OnyouDialog } from './OnyouDialog'
import { onyouText, withSlots } from './shared'
import type { OnyouViewSignInMethod } from './view-model'

export type OnyouSignInStep =
  /** Google, and Apple or an emailed sign-in link where offered */
  | { step: 'methods' }
  /**
   * A browser page opened (Google, Apple) or a sign-in link was emailed. The
   * desktop shows the six-digit code; the relay's page asks the user to
   * enter the same code (and, on first sign-in, the date of birth and
   * country), so nothing is typed here.
   */
  | { step: 'browser'; method: OnyouViewSignInMethod; code: string }
  /** date of birth and country (design preview; the relay asks on its own page) */
  | { step: 'profile' }

export type OnyouSignInError = 'expired' | 'restricted' | 'failed'

export interface OnyouCountry {
  /** ISO 3166 alpha-2 */
  code: string
  name: string
}

const ERROR_KEY = {
  expired: 'codeExpired',
  restricted: 'restricted',
  failed: 'signInError',
} as const

/** The sign-in sheet; which step shows, and what happens next, is the caller's state. */
export function OnyouSignInSheet({
  lang,
  state,
  freeCredits,
  countries,
  defaultCountry = '',
  busy = false,
  error = null,
  embedded = false,
  onGoogle,
  onApple,
  onEmail,
  onChangeEmail,
  onFinish,
  onOpenTerms,
  onOpenPrivacy,
  onClose,
}: {
  readonly lang: Lang
  readonly state: OnyouSignInStep
  readonly freeCredits: number
  readonly countries: readonly OnyouCountry[]
  readonly defaultCountry?: string
  readonly busy?: boolean
  readonly error?: OnyouSignInError | null
  readonly embedded?: boolean
  readonly onGoogle: () => void
  /** absent while the relay has no Apple sign-in: the button is hidden */
  readonly onApple?: (() => void) | undefined
  /** absent while the relay sends no mail: the email form is hidden */
  readonly onEmail?: ((email: string) => void) | undefined
  /** back to the methods from a pending email sign-in */
  readonly onChangeEmail: () => void
  readonly onFinish: (profile: { birthDate: string; country: string }) => void
  readonly onOpenTerms: () => void
  readonly onOpenPrivacy: () => void
  /** closes the sheet and stops a pending sign-in */
  readonly onClose: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const errorText = error ? t(ERROR_KEY[error]) : null
  return (
    <OnyouDialog
      label={t('signInTitle')}
      closeLabel={t('close')}
      className="oy-signin"
      embedded={embedded}
      onClose={onClose}
    >
      {state.step === 'methods' && (
        <MethodsStep
          lang={lang}
          freeCredits={freeCredits}
          busy={busy}
          onGoogle={onGoogle}
          onApple={onApple}
          onEmail={onEmail}
          onOpenTerms={onOpenTerms}
          onOpenPrivacy={onOpenPrivacy}
        />
      )}
      {state.step === 'browser' && (
        <>
          {/* email: the link arrives by mail; Google and Apple: a browser page opened */}
          <h3 className="oy-dialog-title">
            {state.method === 'email' ? t('emailWaitTitle') : t('browserTitle')}
          </h3>
          <p className="oy-dialog-lead">
            {state.method === 'email' ? t('emailWaitLead') : t('browserLead')}
          </p>
          <div className="oy-code shown" aria-label={state.code.split('').join(' ')}>
            {state.code.split('').map((digit, i) => (
              <span key={i} className="oy-code-cell" aria-hidden="true">
                {digit}
              </span>
            ))}
          </div>
          <p className="oy-fine" role="status">
            {t('browserWaiting')}
          </p>
          {state.method === 'email' && (
            <p className="oy-fine">
              <button type="button" className="oy-link" onClick={onChangeEmail}>
                {t('otherEmail')}
              </button>
            </p>
          )}
          <button type="button" className="oy-btn wide" onClick={onClose}>
            {t('cancel')}
          </button>
        </>
      )}
      {state.step === 'profile' && (
        <ProfileStep
          lang={lang}
          freeCredits={freeCredits}
          countries={countries}
          defaultCountry={defaultCountry}
          busy={busy}
          onFinish={onFinish}
        />
      )}
      {errorText && (
        <p className="oy-error" role="alert">
          {errorText}
        </p>
      )}
    </OnyouDialog>
  )
}

function ProviderMark({ letter }: { readonly letter: string }): React.JSX.Element {
  // placeholder marks until the official Google and Apple buttons are added
  return (
    <span className="oy-idp" aria-hidden="true">
      {letter}
    </span>
  )
}

function MethodsStep({
  lang,
  freeCredits,
  busy,
  onGoogle,
  onApple,
  onEmail,
  onOpenTerms,
  onOpenPrivacy,
}: {
  readonly lang: Lang
  readonly freeCredits: number
  readonly busy: boolean
  readonly onGoogle: () => void
  /** absent while the relay has no Apple sign-in: the button is hidden */
  readonly onApple?: (() => void) | undefined
  /** absent while the relay sends no mail: the email form is hidden */
  readonly onEmail?: ((email: string) => void) | undefined
  readonly onOpenTerms: () => void
  readonly onOpenPrivacy: () => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const [email, setEmail] = useState('')
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  return (
    <>
      <h3 className="oy-dialog-title">{t('signInTitle')}</h3>
      <p className="oy-dialog-lead">{t('signInLead', { n: freeCredits })}</p>
      <button type="button" className="oy-btn wide" disabled={busy} onClick={onGoogle}>
        <ProviderMark letter="G" />
        {t('withGoogle')}
      </button>
      {onApple && (
        <button type="button" className="oy-btn wide" disabled={busy} onClick={onApple}>
          <ProviderMark letter="A" />
          {t('withApple')}
        </button>
      )}
      {onEmail && (
        <>
          <div className="oy-or" aria-hidden="true">
            <i />
            {t('or')}
            <i />
          </div>
          <form
            className="oy-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (valid && !busy) onEmail(email.trim())
            }}
          >
            <label className="oy-label">
              {t('email')}
              <input
                className="oy-field"
                type="email"
                autoComplete="email"
                placeholder={t('emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button type="submit" className="oy-btn primary wide" disabled={!valid || busy}>
              {t('emailCode')}
            </button>
          </form>
        </>
      )}
      <p className="oy-fine">
        {t('fineAdults')}{' '}
        {withSlots(t('fineAgree'), {
          terms: (
            <button type="button" className="oy-link" onClick={onOpenTerms}>
              {t('terms')}
            </button>
          ),
          privacy: (
            <button type="button" className="oy-link" onClick={onOpenPrivacy}>
              {t('privacy')}
            </button>
          ),
        })}
      </p>
    </>
  )
}

function ProfileStep({
  lang,
  freeCredits,
  countries,
  defaultCountry,
  busy,
  onFinish,
}: {
  readonly lang: Lang
  readonly freeCredits: number
  readonly countries: readonly OnyouCountry[]
  readonly defaultCountry: string
  readonly busy: boolean
  readonly onFinish: (profile: { birthDate: string; country: string }) => void
}): React.JSX.Element {
  const t = onyouText(lang)
  const [birthDate, setBirthDate] = useState('')
  const [country, setCountry] = useState(defaultCountry)
  const ready = /^\d{4}-\d{2}-\d{2}$/.test(birthDate) && country !== ''
  return (
    <form
      className="oy-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready && !busy) onFinish({ birthDate, country })
      }}
    >
      <h3 className="oy-dialog-title">{t('profileTitle')}</h3>
      <p className="oy-dialog-lead">{t('profileLead')}</p>
      <div className="oy-two">
        <label className="oy-label">
          {t('birthDate')}
          <input
            className="oy-field"
            type="date"
            autoComplete="bday"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </label>
        <label className="oy-label">
          {t('country')}
          <select
            className="oy-field"
            autoComplete="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="" disabled>
              {t('chooseCountry')}
            </option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="submit" className="oy-btn primary wide" disabled={!ready || busy}>
        {t('finish', { n: freeCredits })}
      </button>
    </form>
  )
}
