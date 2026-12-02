import { useEffect, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  ONYOU_SUPPORT_EMAIL,
  OnyouSettingsSection,
  onyouT,
  type OnyouSettingsView,
} from '@genoffice/ui/onyou-ai-ui'
import '@genoffice/ui/onyou-ai.css'
import { useOnyouAi } from './use-onyou-ai'
import { useOnyouAiDialogs } from './OnyouAiDialogs'

/**
 * Settings › Onyou AI. Billing, cancelling, receipts and invoices open the
 * payment provider's customer page in the browser.
 */
export function OnyouSettingsPane({ lang }: { readonly lang: Lang }): React.JSX.Element {
  const onyou = useOnyouAi()
  const dialogs = useOnyouAiDialogs(onyou, lang)
  const [view, setView] = useState<OnyouSettingsView | null>(null)
  /** a confirmed deletion the relay did not carry out (or does not offer yet) */
  const [deleteFailed, setDeleteFailed] = useState(false)
  const signedIn = onyou?.signedIn ?? false
  const balanceUnits = onyou?.balanceUnits ?? null
  useEffect(() => {
    if (!onyou) return undefined
    let live = true
    void onyou.loadSettings().then((v) => live && setView(v))
    return () => {
      live = false
    }
    // reload when the account or balance changes; the controller is rebuilt every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, balanceUnits])
  return (
    <>
      <h3 className="set-pane-title">{onyouT(lang, 'productName')}</h3>
      <OnyouSettingsSection
        lang={lang}
        view={signedIn ? view : null}
        onSignIn={dialogs.openSignIn}
        onAddCredits={dialogs.openPlans}
        onManageSubscription={() => onyou?.openPortal()}
        onOpenReceipt={() => onyou?.openPortal()}
        onOpenInvoices={() => onyou?.openPortal()}
        onSignOut={() => onyou?.signOut()}
        onOpenRefundPolicy={() => onyou?.openPolicy('refunds', lang)}
        // after the section's own confirmation; signs out once the relay deleted it
        onDeleteAccount={() => {
          setDeleteFailed(false)
          void onyou?.deleteAccount().then((result) => setDeleteFailed(result !== 'ok'))
        }}
      />
      {deleteFailed && (
        <p className="oy-error" role="alert">
          {onyouT(lang, 'deleteFailed', { email: ONYOU_SUPPORT_EMAIL })}
        </p>
      )}
      {dialogs.dialogs}
    </>
  )
}
