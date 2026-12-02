/**
 * Dev-only gallery of the Onyou AI screens with sample data, so they can be
 * reviewed in light, dark and system themes without the relay. Not bundled
 * into any app; served by tools/onyou-ai-preview.
 */
import React from 'react'
import { AI_PROVIDERS, type AiSettings } from '@genoffice/ai-provider/browser'
import { AiModelPicker, type AiModelPickerBridge } from '../../AiModelPicker'
import type { Lang } from '@genoffice/i18n'
import { OnyouChooseAiCard, OnyouSignedInNote } from '../OnyouChooseAiCard'
import { OnyouPickerSection, OnyouOwnAiSection, onyouDefaultOwnRows } from '../OnyouPickerSections'
import { OnyouSignInSheet } from '../OnyouSignInSheet'
import { OnyouBalancePill, OnyouReceipt } from '../OnyouReceipt'
import { OnyouCreditsAddedNote, OnyouStoppedDocCard } from '../OnyouDocumentCard'
import { OnyouEstimateCard } from '../OnyouEstimateCard'
import { OnyouPlansDialog } from '../OnyouPlansDialog'
import { OnyouDeleteConfirm, OnyouSettingsSection } from '../OnyouSettingsSection'
import { DocIcon, IconMic, onyouText, tierName } from '../shared'
import { voiceUnits } from '../view-model'
import {
  credits as c,
  SAMPLE_ACCOUNT,
  SAMPLE_BALANCE,
  SAMPLE_COUNTRIES,
  SAMPLE_FREE_BALANCE,
  SAMPLE_SETTINGS,
  samplePrices,
} from './fixtures'

const noop = () => {}

/** One configured key (OpenRouter) so the real picker lists a provider under "Your own AI". */
const STUB_SETTINGS = {
  provider: 'openrouter',
  providers: Object.fromEntries(
    AI_PROVIDERS.map((meta) => [
      meta.id,
      meta.id === 'openrouter' ? { model: 'openai/gpt-5-mini', apiKey: 'preview' } : { model: '' },
    ]),
  ),
} as unknown as AiSettings

const STUB_BRIDGE: AiModelPickerBridge = {
  getSettings: () => Promise.resolve(STUB_SETTINGS),
  setSettings: () => Promise.resolve(),
  openModelSettings: noop,
}

function Column({
  title,
  children,
  composer,
}: {
  readonly title: string
  readonly children: React.ReactNode
  readonly composer?: React.ReactNode
}) {
  return (
    <div className="pv-col">
      <div className="pv-col-head">{title}</div>
      <div className="pv-thread">{children}</div>
      {composer}
    </div>
  )
}

function Composer({
  chip,
  need = false,
  extra,
  text,
}: {
  readonly chip: string
  readonly need?: boolean
  readonly extra?: React.ReactNode
  readonly text?: string
}) {
  return (
    <div className="pv-composer">
      <div className={text ? 'pv-composer-text' : 'pv-composer-text ph'}>
        {text ?? 'Ask, or describe a document to make'}
      </div>
      <div className="pv-composer-foot">
        <span className={`ai-model-chip${need ? ' oy-need' : ''}`}>{chip} ▾</span>
        {extra}
      </div>
    </div>
  )
}

const User = ({ children }: { readonly children: React.ReactNode }) => (
  <div className="pv-user">{children}</div>
)
const Bot = ({ children }: { readonly children: React.ReactNode }) => (
  <div className="pv-bot">{children}</div>
)
const Done = ({ name, what, kind }: { name: string; what: string; kind: 'document' | 'sheet' }) => (
  <div className="oy-doc-card">
    <span className="oy-doc-icon">
      <DocIcon kind={kind} />
    </span>
    <div className="oy-grow oy-doc-text">
      <b>{name}</b>
      <small>{what}</small>
    </div>
  </div>
)

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="pv-section" data-section={n}>
      <h2>
        <span>{n}</span>
        {title}
      </h2>
      <div className="pv-row">{children}</div>
    </section>
  )
}

export function OnyouAiPreview({ lang }: { readonly lang: Lang }): React.JSX.Element {
  const t = onyouText(lang)
  const pill = (units: number) => (
    <OnyouBalancePill lang={lang} balanceUnits={units} onAddCredits={noop} />
  )
  return (
    <div className="pv-page">
      <Section n={1} title="First run">
        <Column title="Chat" composer={<Composer chip={t('chooseAi')} need />}>
          <User>Summarize this report in five bullet points.</User>
          <OnyouChooseAiCard lang={lang} freeCredits={20} onSignIn={noop} onConnectOwn={noop} />
        </Column>
        <Column title="Report summary" composer={<Composer chip={tierName(lang, 'auto')} />}>
          <User>Summarize this report in five bullet points.</User>
          <OnyouSignedInNote lang={lang} name={SAMPLE_ACCOUNT.name} freeCredits={20} />
          <Bot>Revenue rose 8% to $4.2M, led by renewals. New sales were flat. Costs fell 3%.</Bot>
          <OnyouReceipt
            lang={lang}
            receipt={{ chargedUnits: c(1.2), balanceUnits: c(18.8), rows: [] }}
            onAddCredits={noop}
          />
        </Column>
      </Section>

      <Section n={2} title="Model picker">
        <div className="pv-menu">
          <OnyouPickerSection
            lang={lang}
            signedIn={false}
            account={null}
            balanceUnits={null}
            selectedTier={null}
            freeCredits={20}
            onPickTier={noop}
            onSignIn={noop}
            onAddCredits={noop}
            onAccount={noop}
          />
          <OnyouOwnAiSection
            lang={lang}
            rows={onyouDefaultOwnRows(lang, { onAccount: noop, onLocal: noop })}
            onMoreOptions={noop}
          />
        </div>
        <div className="pv-menu">
          <OnyouPickerSection
            lang={lang}
            signedIn
            account={SAMPLE_ACCOUNT}
            balanceUnits={c(698)}
            selectedTier="auto"
            freeCredits={20}
            onPickTier={noop}
            onSignIn={noop}
            onAddCredits={noop}
            onAccount={noop}
          />
          <OnyouOwnAiSection
            lang={lang}
            rows={[
              ...onyouDefaultOwnRows(lang, { onAccount: noop, onLocal: noop }),
              { id: 'or', title: 'OpenRouter key', detail: t('ownKeyDetail'), onPick: noop },
            ]}
            onMoreOptions={noop}
          />
        </div>
      </Section>

      <Section n={3} title="Receipts, dictation and low balance">
        <Column title="Q3 numbers" composer={<Composer chip={tierName(lang, 'auto')} />}>
          <User>Put the final Q3 numbers into the report and the budget sheet.</User>
          <Done name="Q3 report.docx" what="Updated 3 paragraphs" kind="document" />
          <Done name="Budget 2026.xlsx" what="Updated 6 cells" kind="sheet" />
          <Bot>Both documents now use the final Q3 numbers.</Bot>
          <OnyouReceipt
            lang={lang}
            defaultOpen
            receipt={{
              chargedUnits: c(2.6),
              balanceUnits: c(695.4),
              rows: [
                { kind: 'document', name: 'Q3 report.docx', units: c(1.4) },
                { kind: 'document', name: 'Budget 2026.xlsx', units: c(1.2) },
              ],
            }}
            onAddCredits={noop}
          />
          <User>
            <span className="pv-spoken">
              <IconMic />
            </span>
            Add a short note under the table that says the figures are final.
          </User>
          <Done name="Budget 2026.xlsx" what="Added 1 note" kind="sheet" />
          <OnyouReceipt
            lang={lang}
            defaultOpen
            receipt={{
              chargedUnits: c(1.6),
              balanceUnits: c(693.8),
              rows: [
                { kind: 'document', name: 'Budget 2026.xlsx', units: c(1.3) },
                { kind: 'voice', seconds: 20, units: voiceUnits(20) },
              ],
            }}
            onAddCredits={noop}
          />
        </Column>
        <Column
          title="Q3 numbers"
          composer={<Composer chip={tierName(lang, 'auto')} extra={pill(c(4.1))} />}
        >
          <User>Shorten the summary to one paragraph.</User>
          <Done name="Q3 report.docx" what="Rewrote 1 paragraph" kind="document" />
          <Bot>Done. The summary is now 62 words.</Bot>
          <OnyouReceipt
            lang={lang}
            receipt={{ chargedUnits: c(0.9), balanceUnits: c(4.1), rows: [] }}
            onAddCredits={noop}
          />
        </Column>
      </Section>

      <Section n={4} title="One of two documents stopped">
        <Column
          title="Q3 numbers"
          composer={<Composer chip={tierName(lang, 'auto')} extra={pill(c(0.3))} />}
        >
          <User>Put the final Q3 numbers into the report and the budget sheet.</User>
          <Done name="Q3 report.docx" what="Updated 3 paragraphs" kind="document" />
          <OnyouStoppedDocCard
            lang={lang}
            doc={{
              name: 'Budget 2026.xlsx',
              kind: 'sheet',
              neededUnits: c(1.2),
              state: 'notStarted',
            }}
            onAddCredits={noop}
            onRetry={noop}
          />
          <Bot>
            The report is updated. The budget sheet is unchanged: there were not enough credits to
            start it.
          </Bot>
          <OnyouReceipt
            lang={lang}
            offerAddCredits={false}
            receipt={{ chargedUnits: c(1.4), balanceUnits: c(0.3), rows: [] }}
            onAddCredits={noop}
          />
        </Column>
        <Column title="Q3 numbers" composer={<Composer chip={tierName(lang, 'auto')} />}>
          <User>Put the final Q3 numbers into the report and the budget sheet.</User>
          <Done name="Q3 report.docx" what="Updated 3 paragraphs" kind="document" />
          <OnyouStoppedDocCard
            lang={lang}
            doc={{ name: 'Budget 2026.xlsx', kind: 'sheet', neededUnits: c(1.2), state: 'ready' }}
            onAddCredits={noop}
            onRetry={noop}
          />
          <Bot>
            The report is updated. The budget sheet is unchanged: there were not enough credits to
            start it.
          </Bot>
          <OnyouReceipt
            lang={lang}
            receipt={{ chargedUnits: c(1.4), balanceUnits: c(600.3), rows: [] }}
            onAddCredits={noop}
          />
          <OnyouCreditsAddedNote lang={lang} addedUnits={c(600)} balanceUnits={c(600.3)} />
        </Column>
      </Section>

      <Section n={5} title="Estimate before a large run">
        <Column
          title="Q3 numbers"
          composer={
            <>
              <OnyouEstimateCard
                lang={lang}
                estimate={{
                  tier: 'best',
                  lowUnits: c(12),
                  highUnits: c(18),
                  balanceUnits: c(698),
                  pages: 14,
                  alternative: { tier: 'auto', units: c(4) },
                }}
                onRun={noop}
                onUseTier={noop}
                onAddCredits={noop}
              />
              <Composer
                chip={tierName(lang, 'best')}
                text="Rewrite the whole report in a formal tone"
              />
            </>
          }
        >
          <span />
        </Column>
        <Column
          title="Q3 numbers"
          composer={
            <>
              <OnyouEstimateCard
                lang={lang}
                estimate={{
                  tier: 'best',
                  lowUnits: c(4),
                  highUnits: c(6),
                  balanceUnits: c(3.1),
                  alternative: { tier: 'auto', units: c(1.4) },
                }}
                onRun={noop}
                onUseTier={noop}
                onAddCredits={noop}
              />
              <Composer
                chip={tierName(lang, 'best')}
                text="Tighten the wording of section 2"
                extra={pill(c(3.1))}
              />
            </>
          }
        >
          <User>Shorten the summary to one paragraph.</User>
          <Done name="Q3 report.docx" what="Rewrote 1 paragraph" kind="document" />
          <OnyouReceipt
            lang={lang}
            receipt={{ chargedUnits: c(0.9), balanceUnits: c(3.1), rows: [] }}
            onAddCredits={noop}
          />
        </Column>
      </Section>

      <Section n={6} title="Account (Settings section)">
        <div className="pv-settings">
          <OnyouSettingsSection
            lang={lang}
            view={SAMPLE_SETTINGS}
            onSignIn={noop}
            onAddCredits={noop}
            onManageSubscription={noop}
            onOpenReceipt={noop}
            onOpenInvoices={noop}
            onSignOut={noop}
            onDeleteAccount={noop}
            onOpenRefundPolicy={noop}
          />
        </div>
        <OnyouDeleteConfirm
          lang={lang}
          embedded
          balanceUnits={SAMPLE_SETTINGS.balance.balanceUnits}
          subscription={SAMPLE_SETTINGS.subscription}
          onOpenRefundPolicy={noop}
          onCancel={noop}
          onConfirm={noop}
        />
      </Section>

      <Section n={7} title="Add credits by billing country">
        <OnyouPlansDialog
          lang={lang}
          embedded
          prices={samplePrices('USD')}
          balance={SAMPLE_FREE_BALANCE}
          creditsPerEdit={1.4}
          onCheckout={noop}
          onClose={noop}
        />
        <OnyouPlansDialog
          lang={lang}
          embedded
          defaultYearly
          prices={samplePrices('KRW')}
          balance={SAMPLE_FREE_BALANCE}
          creditsPerEdit={1.4}
          onCheckout={noop}
          onClose={noop}
        />
        <OnyouPlansDialog
          lang={lang}
          embedded
          prices={samplePrices('EUR')}
          balance={SAMPLE_BALANCE}
          creditsPerEdit={1.4}
          onCheckout={noop}
          onClose={noop}
        />
      </Section>

      <Section n={9} title="Picker in place (AiModelPicker with the onyou prop)">
        <div className="pv-picker-stage">
          <AiModelPicker
            bridge={STUB_BRIDGE}
            lang={lang}
            onyou={{
              renderSection: () => (
                <OnyouPickerSection
                  lang={lang}
                  signedIn
                  account={SAMPLE_ACCOUNT}
                  balanceUnits={c(698)}
                  selectedTier={null}
                  freeCredits={20}
                  onPickTier={noop}
                  onSignIn={noop}
                  onAddCredits={noop}
                  onAccount={noop}
                />
              ),
              renderOwn: (list, more) => (
                <OnyouOwnAiSection lang={lang} onMoreOptions={more}>
                  {list}
                </OnyouOwnAiSection>
              ),
              activeLabel: null,
              chooseLabel: t('chooseAi'),
            }}
          />
        </div>
      </Section>

      <Section n={8} title="Sign in">
        {(
          [
            { step: 'methods' },
            { step: 'browser', method: 'email', code: '419207' },
            { step: 'browser', method: 'google', code: '419207' },
            { step: 'profile' },
          ] as const
        ).map((state) => (
          <OnyouSignInSheet
            key={state.step + ('method' in state ? state.method : '')}
            lang={lang}
            embedded
            state={state}
            freeCredits={20}
            countries={SAMPLE_COUNTRIES}
            defaultCountry="US"
            onGoogle={noop}
            onApple={noop}
            onEmail={noop}
            onChangeEmail={noop}
            onFinish={noop}
            onOpenTerms={noop}
            onOpenPrivacy={noop}
            onClose={noop}
          />
        ))}
      </Section>
    </div>
  )
}
