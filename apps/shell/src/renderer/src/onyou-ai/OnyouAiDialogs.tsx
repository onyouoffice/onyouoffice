import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  OnyouPlansDialog,
  OnyouSignInSheet,
  type OnyouPriceListView,
  type OnyouSignInError,
  type OnyouSignInStep,
} from '@genoffice/ui/onyou-ai-ui'
import { ONYOU_FREE_GRANT_UNITS, type OnyouAiController } from './use-onyou-ai'

/**
 * The sign-in sheet and the Add credits dialog for one panel, driven by the
 * controller. Returns the open functions and the node to render.
 *
 * A sign-in finished from the sheet records the user's agreement to where
 * requests go (the sheet's fine print and the relay's confirmation page ask
 * for it), then calls `onSignedIn` (the Home chat sends the kept message).
 */
export function useOnyouAiDialogs(
  onyou: OnyouAiController | null,
  lang: Lang,
  onSignedIn?: () => void,
): {
  openSignIn: () => void
  /** undefined while the relay sells no credits: callers hide the entry */
  openPlans: (() => void) | undefined
  dialogs: ReactNode
} {
  const [open, setOpen] = useState<'signIn' | 'plans' | null>(null)
  const [prices, setPrices] = useState<OnyouPriceListView | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)
  // typical credits per edit from the catalog; the edit counts stay hidden until it answers
  const [creditsPerEdit, setCreditsPerEdit] = useState<number | null>(null)

  const signedIn = onyou?.signedIn ?? false
  const onyouRef = useRef(onyou)
  onyouRef.current = onyou
  const onSignedInRef = useRef(onSignedIn)
  onSignedInRef.current = onSignedIn
  // a finished sign-in closes the sheet, records the agreement and resumes the caller
  useEffect(() => {
    if (!signedIn || open !== 'signIn') return
    setOpen(null)
    void onyouRef.current
      ?.approveDisclosure()
      .then(() => onSignedInRef.current?.())
      .catch(() => {})
  }, [signedIn, open])

  useEffect(() => {
    if (open !== 'plans' || !onyou) return
    let live = true
    void onyou.loadPrices().then((p) => live && setPrices(p))
    void onyou.loadCreditsPerEdit().then((n) => live && setCreditsPerEdit(n))
    return () => {
      live = false
    }
    // loadPrices is rebuilt every render; reload only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!onyou) return { openSignIn: () => {}, openPlans: undefined, dialogs: null }

  const device = onyou.device
  // the desktop shows the device code; the relay's page (opened from the email
  // link, or after Google and Apple) asks for the same code and, on the first
  // sign-in, the date of birth and country
  const step: OnyouSignInStep =
    device.status === 'waiting'
      ? { step: 'browser', method: device.method, code: device.code }
      : { step: 'methods' }
  const error: OnyouSignInError | null =
    device.status === 'restricted'
      ? 'restricted'
      : device.status === 'expired'
        ? 'expired'
        : device.status === 'error'
          ? 'failed'
          : null

  const dialogs =
    open === 'signIn' ? (
      <OnyouSignInSheet
        lang={lang}
        state={step}
        freeCredits={ONYOU_FREE_GRANT_UNITS / 10_000}
        countries={[]}
        busy={device.status === 'starting'}
        error={error}
        onGoogle={() => onyou.signIn('google')}
        // the relay has no Apple sign-in and no mailer yet; pass onApple and onEmail once it does
        onChangeEmail={() => onyou.cancelSignIn()}
        onFinish={() => {}}
        onOpenTerms={() => onyou.openPolicy('terms', lang)}
        onOpenPrivacy={() => onyou.openPolicy('privacy', lang)}
        onClose={() => {
          if (device.status === 'waiting' || device.status === 'starting') onyou.cancelSignIn()
          setOpen(null)
        }}
      />
    ) : open === 'plans' ? (
      <OnyouPlansDialog
        lang={lang}
        prices={prices}
        balance={
          onyou.balanceUnits === null
            ? null
            : {
                balanceUnits: onyou.balanceUnits,
                freeUnits: onyou.freeUnits,
                freeGrantUnits: ONYOU_FREE_GRANT_UNITS,
                freeExpiresAt: onyou.freeExpiresAt,
              }
        }
        creditsPerEdit={creditsPerEdit}
        busy={checkingOut}
        onCheckout={(sku) => {
          setCheckingOut(true)
          void onyou.checkout(sku).then((ok) => {
            setCheckingOut(false)
            if (ok) setOpen(null)
          })
        }}
        onClose={() => setOpen(null)}
      />
    ) : null

  return {
    openSignIn: () => setOpen('signIn'),
    openPlans: onyou.billingOpen ? () => setOpen(signedIn ? 'plans' : 'signIn') : undefined,
    dialogs,
  }
}
