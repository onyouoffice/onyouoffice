import { useEffect, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import type { AiModelPickerOnyou } from '@genoffice/ui'
import {
  OnyouOwnAiSection,
  OnyouPickerSection,
  onyouT,
  tierName,
  type OnyouViewTier,
} from '@genoffice/ui/onyou-ai-ui'
import { ONYOU_FREE_GRANT_UNITS, type OnyouAiController } from './use-onyou-ai'

/**
 * The model picker's Onyou AI sections for the Home chat. Undefined while the
 * feature is off, so the picker renders exactly as before.
 */
export function onyouPickerSections(
  onyou: OnyouAiController | null,
  lang: Lang,
  actions: {
    openSignIn: () => void
    openPlans?: (() => void) | undefined
    openSettings?: (() => void) | undefined
  },
): AiModelPickerOnyou | undefined {
  if (!onyou) return undefined
  const { openPlans } = actions
  return {
    renderSection: (close) => (
      <PickerSection
        onyou={onyou}
        lang={lang}
        signedIn={onyou.signedIn}
        account={onyou.account}
        balanceUnits={onyou.balanceUnits}
        selectedTier={onyou.selectedTier}
        freeCredits={ONYOU_FREE_GRANT_UNITS / 10_000}
        // writes the 'onyou' provider and the tier into the AI settings
        onPickTier={(tier) => {
          close()
          void onyou.pickTier(tier).catch(() => {})
        }}
        onSignIn={() => {
          close()
          actions.openSignIn()
        }}
        onAddCredits={
          openPlans &&
          (() => {
            close()
            openPlans()
          })
        }
        onAccount={() => {
          close()
          actions.openSettings?.()
        }}
      />
    ),
    renderOwn: (list, more) => (
      <OnyouOwnAiSection lang={lang} onMoreOptions={more}>
        {list}
      </OnyouOwnAiSection>
    ),
    activeLabel: onyou.selectedTier ? tierName(lang, onyou.selectedTier) : null,
    chooseLabel: onyouT(lang, 'chooseAi'),
  }
}

/** The picker's Onyou section with the relay's per-task cost figures, read when the menu opens. */
function PickerSection({
  onyou,
  ...props
}: { readonly onyou: OnyouAiController } & Omit<
  Parameters<typeof OnyouPickerSection>[0],
  'tierCredits'
>): React.JSX.Element {
  const [tierCredits, setTierCredits] = useState<Partial<Record<OnyouViewTier, number>> | null>(
    null,
  )
  useEffect(() => {
    let live = true
    void onyou
      .loadTierCredits()
      .then((value) => live && setTierCredits(value))
      .catch(() => {})
    return () => {
      live = false
    }
    // read once per opening (and per sign-in); the controller is rebuilt every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.signedIn])
  return <OnyouPickerSection {...props} tierCredits={tierCredits} />
}
