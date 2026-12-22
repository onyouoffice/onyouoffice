import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OnyouEstimateCard } from '../src/onyou-ai/OnyouEstimateCard'
import { OnyouBalancePill, OnyouReceipt } from '../src/onyou-ai/OnyouReceipt'
import { OnyouPlansDialog } from '../src/onyou-ai/OnyouPlansDialog'
import { OnyouStoppedDocCard } from '../src/onyou-ai/OnyouDocumentCard'
import { samplePrices } from '../src/onyou-ai/preview/fixtures'
import { ONYOU_AI_ENABLED } from '../src/features'
import { LANGS } from '@genoffice/i18n'
import { OnyouChooseAiCard } from '../src/onyou-ai/OnyouChooseAiCard'
import { OnyouConsentCard } from '../src/onyou-ai/OnyouConsentCard'
import { OnyouPickerSection } from '../src/onyou-ai/OnyouPickerSections'
import { OnyouDeleteConfirm, OnyouSettingsSection } from '../src/onyou-ai/OnyouSettingsSection'
import { OnyouSignInSheet } from '../src/onyou-ai/OnyouSignInSheet'
import { onyouT } from '../src/onyou-ai/strings-onyou-ai'

const c = (n: number) => Math.round(n * 10_000)
const noop = () => {}
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)

describe('Onyou AI switch', () => {
  it('ships on', () => {
    expect(ONYOU_AI_ENABLED).toBe(true)
  })
})

describe('OnyouReceipt', () => {
  it('reads "used · left" and stays quiet above 10 credits', () => {
    const out = html(
      createElement(OnyouReceipt, {
        lang: 'en',
        receipt: { chargedUnits: c(1.2), balanceUnits: c(698), rows: [] },
        onAddCredits: noop,
      }),
    )
    expect(out).toContain('1.2 credits · 698 left')
    expect(out).not.toContain('Add credits')
    expect(out).not.toContain(' low')
  })

  it('turns amber with Add credits under 10 credits', () => {
    const out = html(
      createElement(OnyouReceipt, {
        lang: 'en',
        receipt: { chargedUnits: c(0.9), balanceUnits: c(4.1), rows: [] },
        onAddCredits: noop,
      }),
    )
    expect(out).toContain('oy-receipt low')
    expect(out).toContain('Add credits')
  })

  it('opens a breakdown with a dictation row', () => {
    const out = html(
      createElement(OnyouReceipt, {
        lang: 'en',
        defaultOpen: true,
        receipt: {
          chargedUnits: c(1.6),
          balanceUnits: c(693.8),
          rows: [
            { kind: 'document', name: 'Budget 2026.xlsx', units: c(1.3) },
            { kind: 'voice', seconds: 20, units: c(0.3) },
          ],
        },
        onAddCredits: noop,
      }),
    )
    expect(out).toContain('Dictation, 20 sec')
    expect(out).toContain('aria-expanded="true"')
  })

  it('shows the composer pill only while low', () => {
    const pill = (units: number) =>
      html(createElement(OnyouBalancePill, { lang: 'en', balanceUnits: units, onAddCredits: noop }))
    expect(pill(c(12))).toBe('')
    expect(pill(c(4.1))).toContain('4.1 left')
  })
})

describe('OnyouEstimateCard', () => {
  const card = (highUnits: number, balanceUnits: number) =>
    html(
      createElement(OnyouEstimateCard, {
        lang: 'en',
        estimate: {
          tier: 'best',
          lowUnits: Math.round(highUnits * 0.7),
          highUnits,
          balanceUnits,
          alternative: { tier: 'fast', units: c(4) },
        },
        onRun: noop,
        onUseTier: noop,
        onAddCredits: noop,
      }),
    )

  it('stays hidden for an ordinary run', () => {
    expect(card(c(3), c(698))).toBe('')
  })

  it('asks before a large run', () => {
    expect(card(c(18), c(698))).toContain('This will use about')
  })

  it('leads with the way out when the run may not fit', () => {
    const out = card(c(6), c(3.1))
    expect(out).toContain('This may need more than you have')
    expect(out.indexOf('Add credits')).toBeLessThan(out.indexOf('Use Standard'))
  })
})

describe('OnyouStoppedDocCard', () => {
  it('offers Add credits, then the retry for that document only', () => {
    const doc = { name: 'Budget 2026.xlsx', kind: 'sheet' as const, neededUnits: c(1.2) }
    const before = html(
      createElement(OnyouStoppedDocCard, {
        lang: 'en',
        doc: { ...doc, state: 'notStarted' },
        onAddCredits: noop,
        onRetry: noop,
      }),
    )
    expect(before).toContain('Not started · needs about 1.2 credits')
    const after = html(
      createElement(OnyouStoppedDocCard, {
        lang: 'en',
        doc: { ...doc, state: 'ready' },
        onAddCredits: noop,
        onRetry: noop,
      }),
    )
    expect(after).toContain('Update this sheet')
  })
})

describe('OnyouPlansDialog', () => {
  const dialog = (currency: 'USD' | 'KRW', defaultYearly = false) =>
    html(
      createElement(OnyouPlansDialog, {
        lang: 'ko',
        embedded: true,
        defaultYearly,
        prices: samplePrices(currency),
        balance: null,
        creditsPerEdit: 1.4,
        onCheckout: noop,
        onClose: noop,
      }),
    )

  it('hides the edit counts until the catalog gives credits per edit', () => {
    const waiting = html(
      createElement(OnyouPlansDialog, {
        lang: 'en',
        embedded: true,
        prices: samplePrices('USD'),
        balance: null,
        creditsPerEdit: null,
        onCheckout: noop,
        onClose: noop,
      }),
    )
    expect(waiting).not.toMatch(/\d+ edits/)
    expect(waiting).toContain('Unused credits roll over one month, then expire.')
    expect(waiting).toContain('Never expire.')
    expect(dialog('KRW')).toMatch(/편집할 수 있습니다/)
  })

  it('follows the billing currency, not the UI language', () => {
    const usd = dialog('USD')
    expect(usd).toContain('$10')
    expect(usd).not.toContain('US$')
    expect(usd).not.toContain('₩')
  })

  it('states KRW with VAT and the yearly price per month', () => {
    const krw = dialog('KRW', true)
    expect(krw).toContain('₩159,000')
    expect(krw).toContain('₩13,250')
    expect(krw).toContain('부가가치세')
  })
})

describe('Onyou naming and the picker tiers', () => {
  const section = (signedIn: boolean, lang: 'en' | 'ko' = 'en') =>
    html(
      createElement(OnyouPickerSection, {
        lang,
        signedIn,
        account: null,
        balanceUnits: signedIn ? c(20) : null,
        selectedTier: signedIn ? 'fast' : null,
        freeCredits: 20,
        onPickTier: noop,
        onSignIn: noop,
        onAddCredits: noop,
        onAccount: noop,
      }),
    )

  it('marks the levels whose typical task needs more credits than are left', () => {
    const note = onyouT('en', 'estimateMayNotFit')
    // 20 credits: Advanced (28) and Best (118) may not fit, Standard does
    const out = section(true)
    expect(out.split(note)).toHaveLength(3)
    expect(out.indexOf(note)).toBeGreaterThan(out.indexOf('Advanced'))
    expect(section(false)).not.toContain(note)
  })

  it('names the service "Onyou" in the model menu and lists Standard, Advanced and Best', () => {
    const out = section(true)
    expect(out).toContain('<span>Onyou</span>')
    expect(out).not.toContain('Onyou AI')
    expect(out.indexOf('Standard')).toBeLessThan(out.indexOf('Advanced'))
    expect(out.indexOf('Advanced')).toBeLessThan(out.indexOf('Best'))
    expect(out).not.toContain('Fast')
    expect(out).not.toContain('Balanced')
    expect(out).not.toContain('>Auto<')
    // Fast, the default, is the checked row
    expect(out).toMatch(
      /aria-selected="true"[^>]*><span class="oy-pick-check"><svg[\s\S]*?<b>Standard<\/b>/,
    )
  })

  it('shows an approximate cost per task next to each tier', () => {
    const out = section(true)
    // the static hints until the relay reports its own figures
    expect(out).toContain('about 1.5 credits per task')
    expect(out).toContain('about 28 credits per task')
    expect(out).toContain('about 118 credits per task')
    expect(section(true, 'ko')).toContain('작업당 약 1.5크레딧')
    expect(section(true, 'ko')).toContain('<b>표준</b>')
    expect(section(true, 'ko')).toContain('<b>고급</b>')
    expect(section(true, 'ko')).toContain('<b>최고</b>')
    const relay = html(
      createElement(OnyouPickerSection, {
        lang: 'en',
        signedIn: true,
        account: null,
        balanceUnits: c(20),
        selectedTier: 'fast',
        freeCredits: 20,
        tierCredits: { fast: 0.5, best: 4 },
        onPickTier: noop,
        onSignIn: noop,
        onAddCredits: noop,
        onAccount: noop,
      }),
    )
    expect(relay).toContain('about 0.5 credits per task')
    expect(relay).toContain('about 28 credits per task')
    expect(relay).toContain('about 4 credits per task')
  })

  it('describes the free credits as once at first sign-in, valid 90 days', () => {
    expect(section(false)).toContain('20 free credits once at first sign-in, valid 90 days')
    expect(section(false, 'ko')).toContain('첫 로그인 때 한 번 무료 20크레딧, 90일 동안 사용 가능')
    const card = html(
      createElement(OnyouChooseAiCard, {
        lang: 'en',
        freeCredits: 20,
        onSignIn: noop,
        onConnectOwn: noop,
      }),
    )
    expect(card).toContain('<b>Onyou</b>')
    expect(card).toContain('Get 20 free credits once at first sign-in, valid 90 days')
  })

  it('calls the plan "Onyou Office Pro" in every locale', () => {
    for (const lang of LANGS) {
      expect(onyouT(lang, 'productName')).toBe('Onyou Office Pro')
      expect(onyouT(lang, 'serviceName')).toBe('Onyou')
      for (const key of ['signInTitle', 'deleteTitle', 'settingsSignedOut'] as const) {
        expect(onyouT(lang, key)).not.toContain('Onyou AI')
      }
      for (const key of ['fineRenewal', 'deleteSubscription', 'noSubscriptionDetail'] as const) {
        expect(onyouT(lang, key)).toContain('Onyou Office Pro')
      }
      for (const key of [
        'planMonthly',
        'planAnnual',
        'purchaseMonthly',
        'purchaseAnnual',
      ] as const) {
        expect(onyouT(lang, key)).toMatch(/^Pro /)
      }
      expect(onyouT(lang, 'fineTaxIncluded')).toContain('Paddle')
    }
  })
})

describe('OnyouDeleteConfirm', () => {
  const confirm = (
    subscription: Parameters<typeof OnyouDeleteConfirm>[0]['subscription'],
    lang: 'en' | 'ko' = 'en',
  ) =>
    html(
      createElement(OnyouDeleteConfirm, {
        lang,
        embedded: true,
        balanceUnits: c(42.5),
        subscription,
        onOpenRefundPolicy: noop,
        onCancel: noop,
        onConfirm: noop,
      }),
    )
  const active = {
    status: 'active' as const,
    plan: 'monthly' as const,
    price: '$10',
    date: Date.UTC(2027, 0, 15),
    units: c(700),
  }

  it('shows the balance that is lost, the subscription ending and the refund policy link', () => {
    const out = confirm(active)
    expect(out).toContain('Your remaining 42.5 credits will be lost.')
    expect(out).toContain('canceled at the end of the paid period (')
    expect(out).toContain('You will not be charged again.')
    expect(out).toMatch(
      /Refunds follow the <button[^>]*class="oy-link"[^>]*>refund policy<\/button>\./,
    )
  })

  it('leaves out the subscription line without an active subscription', () => {
    const out = confirm({ status: 'none', planUnits: c(700) })
    expect(out).toContain('Your remaining 42.5 credits will be lost.')
    expect(out).not.toContain('subscription')
  })

  it('reads in Korean', () => {
    const out = confirm(active, 'ko')
    expect(out).toContain('남은 42.5크레딧은 사라집니다.')
    expect(out).toContain('그 뒤로는 더 청구되지 않습니다.')
    expect(out).toContain('환불 정책')
  })
})

describe('Launch without a mailer, Apple sign-in or billing', () => {
  const sheet = (extra: object) =>
    html(
      createElement(OnyouSignInSheet, {
        lang: 'en',
        embedded: true,
        state: { step: 'methods' },
        freeCredits: 20,
        countries: [],
        onGoogle: noop,
        onChangeEmail: noop,
        onFinish: noop,
        onOpenTerms: noop,
        onOpenPrivacy: noop,
        onClose: noop,
        ...extra,
      }),
    )

  it('offers only the sign-in methods it is given', () => {
    const google = sheet({})
    expect(google).toContain('Continue with Google')
    expect(google).not.toContain('Continue with Apple')
    expect(google).not.toContain('type="email"')
    const all = sheet({ onApple: noop, onEmail: noop })
    expect(all).toContain('Continue with Apple')
    expect(all).toContain('type="email"')
  })

  it('shows no purchase entry in the account settings while purchases are closed', () => {
    const settings = (extra: object) =>
      html(
        createElement(OnyouSettingsSection, {
          lang: 'en',
          view: {
            account: { name: '', email: 'a@example.com', method: 'google' },
            balance: {
              balanceUnits: c(20),
              freeUnits: c(20),
              freeGrantUnits: c(20),
              freeExpiresAt: null,
            },
            usedUnits: 0,
            usedSince: null,
            subscription: { status: 'none', planUnits: c(700) },
            purchases: [],
          },
          onSignIn: noop,
          onManageSubscription: noop,
          onOpenReceipt: noop,
          onOpenInvoices: noop,
          onSignOut: noop,
          onDeleteAccount: noop,
          onOpenRefundPolicy: noop,
          ...extra,
        }),
      )
    const entries = ['Add credits', 'See plans', 'Purchases', 'All invoices']
    for (const entry of entries) {
      expect(settings({})).not.toContain(entry)
      expect(settings({ onAddCredits: noop })).toContain(entry)
    }
    expect(settings({})).toContain('Sign out')
  })

  it('still lets a run that may not fit go ahead', () => {
    const out = html(
      createElement(OnyouEstimateCard, {
        lang: 'en',
        estimate: { tier: 'fast', lowUnits: c(4), highUnits: c(6), balanceUnits: c(3) },
        onRun: noop,
        onUseTier: noop,
      }),
    )
    expect(out).toContain('Run with Standard')
    expect(out).not.toContain('Add credits')
  })
})

describe('OnyouConsentCard', () => {
  it('lists each service with its place, and says when agreeing did not work', () => {
    const card = (extra: object = {}) =>
      html(
        createElement(OnyouConsentCard, {
          lang: 'en',
          processors: [
            { name: 'Microsoft Azure OpenAI', region: 'US' },
            { name: 'Cloudflare Workers', region: 'global' },
            { name: 'Somewhere', region: 'undisclosed' },
          ],
          onAgree: noop,
          onCancel: noop,
          ...extra,
        }),
      )
    expect(card()).toContain('Microsoft Azure OpenAI</b><small>United States')
    expect(card()).toContain('Cloudflare Workers</b><small>Worldwide')
    expect(card()).toContain('Somewhere</b><small>Processing region not disclosed')
    expect(card()).toContain('Agree and send')
    expect(card()).not.toContain('role="alert"')
    expect(card({ failed: true })).toContain('role="alert"')
  })
})

describe('Onyou regions', () => {
  it('reads as a place in every language, never as the code Electron gives for the world', () => {
    for (const lang of LANGS) {
      const out = html(
        createElement(OnyouConsentCard, {
          lang,
          processors: ['global', 'undisclosed', 'EU', 'US'].map((region) => ({
            name: 'Service',
            region,
          })),
          onAgree: noop,
          onCancel: noop,
        }),
      )
      const regions = [...out.matchAll(/Service<\/b><small>([^<]*)/g)].map((match) => match[1])
      expect(regions).toHaveLength(4)
      for (const region of regions)
        expect(region).not.toMatch(/^$|001|global|undisclosed|^EU$|^US$/)
    }
  })
})

describe('Onyou failure messages', () => {
  it('name both levels when one needs more credits than are left', () => {
    for (const lang of LANGS) {
      const text = onyouT(lang, 'noticeCreditsTier', { tier: 'TIER', standard: 'STANDARD' })
      expect(text).toContain('TIER')
      expect(text).toContain('STANDARD')
      expect(text).not.toMatch(/[{}]/)
    }
  })

  it('are translated everywhere, and never suggest buying while credits are not on sale', () => {
    const keys = [
      'noticeCredits',
      'noticeCreditsLow',
      'noticeCreditsTier',
      'noticeUnreachable',
      'noticeBusy',
      'noticeAgree',
    ] as const
    for (const key of keys) {
      const texts = LANGS.map((lang) => onyouT(lang, key))
      expect(new Set(texts).size).toBe(LANGS.length)
    }
    for (const lang of LANGS) {
      expect(onyouT(lang, 'noticeCredits')).not.toBe(onyouT(lang, 'noticeCreditsBuy'))
      // it names the button that gives the agreement
      expect(onyouT(lang, 'noticeAgree')).toContain(onyouT(lang, 'consentAgree'))
    }
  })
})
