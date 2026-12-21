import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '@genoffice/i18n'
import {
  modelDisplayName,
  providerThinkingLevels,
  modelDisplayNames,
  type AiSettings,
} from '@genoffice/ai-provider/browser'
import {
  aiModelPickerGroups,
  aiModelPickerSelection,
  withAiModelSelection,
  withModelEffort,
  effortLabel,
  type AiModelPickerSelection,
  type AiModelPickerSubscriptions,
} from './ai-model-picker-options'
import { tierName } from './onyou-ai/shared'
import type { OnyouViewTier } from './onyou-ai/view-model'
import { modelVendorLogoId } from './model-vendor'
import { ProviderLogo } from './provider-logos'
import { useDismissablePopover, useEscapeLayer } from './popover-dismiss'
import { useComposerPopover } from './use-composer-popover'
import { AI_MODEL_PICKER_STRINGS } from './strings-ai-model-picker'

/** the ids Onyou's models are stored as (packages/ai-provider ONYOU_LISTED_MODELS, plus a saved Auto) */
const ONYOU_TIER_IDS: readonly OnyouViewTier[] = ['auto', 'fast', 'balanced', 'best']

/** Each app's preload exposes these under its own namespace; the panel adapts them. */
export interface AiModelPickerBridge {
  readonly getSettings: () => Promise<AiSettings>
  readonly setSettings: (settings: AiSettings) => Promise<void>
  /** fires after any renderer (this one, another tab, the shell settings page) saved ai-settings.json */
  readonly onSettingsChanged?: ((handler: () => void) => () => void) | undefined
  readonly gskLoggedIn?: (() => Promise<boolean>) | undefined
  /** shell: switch to Home and open Settings › AI Model */
  readonly openModelSettings?: (() => Promise<void> | void) | undefined
  /**
   * shell: live state of the ChatGPT plan (codex) and Google AI plan
   * (antigravity) CLIs; a signed-in plan is listed with its models even
   * before the settings page saved anything for it
   */
  readonly getSubscriptionProviders?:
    | (() => Promise<
        Partial<Record<'codex' | 'antigravity', { ready: boolean; models?: readonly string[] }>>
      >)
    | undefined
}

/**
 * Optional Onyou AI sections (shell only, while ONYOU_AI_ENABLED is on). The
 * picker stays free of Onyou AI code: the shell renders the sections.
 */
export interface AiModelPickerOnyou {
  /** the Onyou AI section, above the providers; `close` closes the popover */
  readonly renderSection: (close: () => void) => React.ReactNode
  /** wraps the provider list as "Your own AI"; `more` opens model settings */
  readonly renderOwn: (list: React.ReactNode, more: (() => void) | undefined) => React.ReactNode
  /** the active Onyou AI tier's name, or null while another AI is selected */
  readonly activeLabel: string | null
  /** the chip text while nothing usable is selected ("Choose AI") */
  readonly chooseLabel: string
}

/**
 * Composer footer chip showing the active provider + model; the popover lists
 * every usable provider's models for a one-click switch (saved globally, the
 * same ai-settings.json the settings page edits) and ends with a row that
 * opens that page for keys and new vendors.
 */
export function AiModelPicker({
  bridge,
  lang,
  onyou,
  extraOption,
}: {
  readonly extraOption?: React.ReactNode
  readonly bridge: AiModelPickerBridge
  readonly lang: Lang
  /** absent everywhere except the shell with Onyou AI on: the picker is unchanged */
  readonly onyou?: AiModelPickerOnyou | undefined
}): React.JSX.Element | null {
  const strings = AI_MODEL_PICKER_STRINGS[lang] ?? AI_MODEL_PICKER_STRINGS.en
  const [settings, setSettings] = useState<AiSettings | null>(null)
  const [loggedIn, setLoggedIn] = useState(false)
  const [subscriptions, setSubscriptions] = useState<AiModelPickerSubscriptions>({})
  const [open, setOpen] = useState(false)
  const chipRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement | null>(null)

  // tests render panels without a preload bridge: a throwing getter must not take the panel down
  const refresh = useCallback(() => {
    Promise.resolve()
      .then(() => bridge.getSettings())
      .then(setSettings, () => {})
    Promise.resolve()
      .then(() => bridge.gskLoggedIn?.() ?? false)
      .then(setLoggedIn, () => {})
    // a failed probe keeps the last answer, so the plan groups do not flicker away
    Promise.resolve()
      .then(() => bridge.getSubscriptionProviders?.())
      .then(
        (live) => {
          if (live) setSubscriptions(live)
        },
        () => {},
      )
  }, [bridge])

  useEffect(() => {
    refresh()
    window.addEventListener('focus', refresh)
    let off: (() => void) | undefined
    try {
      off = bridge.onSettingsChanged?.(refresh)
    } catch {
      off = undefined
    }
    return () => {
      window.removeEventListener('focus', refresh)
      off?.()
    }
  }, [bridge, refresh])

  const close = useCallback(() => setOpen(false), [])
  useComposerPopover(open, chipRef, popRef)
  useDismissablePopover(open, close, {
    inside: () => [chipRef.current, popRef.current],
  })
  useEscapeLayer(open, () => {
    close()
    chipRef.current?.focus({ preventScroll: true })
  })

  const groups = useMemo(
    () => (settings ? aiModelPickerGroups(settings, loggedIn, false, subscriptions) : []),
    [settings, loggedIn, subscriptions],
  )
  const current = settings ? aiModelPickerSelection(settings) : null
  const sameGroup = (g: { id: string; endpoint?: string | undefined }) =>
    g.id === current?.provider && (g.id !== 'custom' || g.endpoint === current?.endpoint)
  const currentUsable = groups.some(sameGroup)

  const toggle = () => {
    setOpen((v) => !v)
  }

  const pick = (sel: AiModelPickerSelection) => {
    setOpen(false)
    if (!settings) return
    const next = withAiModelSelection(settings, sel)
    setSettings(next)
    void bridge.setSettings(next).catch(() => {})
  }

  const manage = () => {
    setOpen(false)
    void bridge.openModelSettings?.()
  }

  if (!settings) return null
  /** the plan provider reads in the UI language; ids and models stay as stored */
  const groupLabel = (label: string, id: string) =>
    id === 'codex' ? strings.chatgptPlan : id === 'antigravity' ? strings.googlePlan : label
  /** Onyou's tier ids (fast / balanced / best) read as the tier names Home shows */
  const onyouTier = (provider: string, m: string): OnyouViewTier | null =>
    provider === 'onyou' && ONYOU_TIER_IDS.includes(m as OnyouViewTier)
      ? (m as OnyouViewTier)
      : null
  const modelLabel = (provider: string, m: string) => {
    const tier = onyouTier(provider, m)
    return tier ? tierName(lang, tier) : modelDisplayName(m, strings.auto)
  }
  const onyouActive = Boolean(onyou?.activeLabel)
  const chipText = onyouActive
    ? onyou!.activeLabel!
    : currentUsable && current
      ? (current.model ? modelLabel(current.provider, current.model) : '') ||
        groupLabel(groups.find(sameGroup)?.label ?? '', current.provider)
      : (onyou?.chooseLabel ?? strings.choose)
  const needsChoice = Boolean(onyou) && !onyouActive && !currentUsable

  const config =
    currentUsable && current && !onyouActive ? settings.providers[current.provider] : undefined
  const levels = config && current ? providerThinkingLevels(current.provider, config) : []
  const effort = levels.find((level) => level === config?.thinking?.[config.model])
  const changeEffort = (value: string) => {
    const next = withModelEffort(settings, value)
    setSettings(next)
    void bridge.setSettings(next).catch(refresh)
  }

  const providerList = (
    <div
      className="ai-model-pop-list"
      role={extraOption ? 'listbox' : undefined}
      aria-label={extraOption ? strings.title : undefined}
    >
      {groups.map((g) => (
        <div key={g.endpoint ? `${g.id}:${g.endpoint}` : g.id} className="ai-model-group">
          <div className="ai-model-group-head">
            <ProviderLogo id={g.id} />
            <span>{groupLabel(g.label, g.id)}</span>
          </div>
          {(g.models.length > 0 ? g.models : ['']).map((m, i, list) => {
            const tier = onyouTier(g.id, m)
            const name = tier
              ? tierName(lang, tier)
              : m
                ? modelDisplayNames(list, strings.auto)[i]!
                : list.length > 1
                  ? strings.auto
                  : groupLabel(g.label, g.id)
            const selected = !onyouActive && sameGroup(g) && current?.model === m
            return (
              <button
                key={`${g.id}:${g.endpoint ?? ''}:${m}`}
                type="button"
                role="option"
                aria-selected={selected}
                className={`ai-model-item${selected ? ' selected' : ''}`}
                onClick={() => pick({ provider: g.id, endpoint: g.endpoint, model: m })}
              >
                <span className="ai-model-item-text">{name}</span>
                {selected && (
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                    <path
                      d="M2.5 6.5 5 9l4.5-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )

  return (
    <div className="ai-model-picker">
      <button
        ref={chipRef}
        type="button"
        className={`ai-model-chip${open ? ' open' : ''}${needsChoice ? ' oy-need' : ''}`}
        onClick={toggle}
        aria-haspopup={extraOption ? 'dialog' : 'listbox'}
        aria-expanded={open}
        data-tip={`${strings.title}: ${chipText}`}
        aria-label={`${strings.title}: ${chipText}`}
      >
        {/* the mark of whoever makes the model; of the service it comes through when the name gives no clue */}
        {!onyouActive && currentUsable && current && (
          <ProviderLogo id={modelVendorLogoId(current.model) ?? current.provider} />
        )}
        <span className="ai-model-chip-text">{chipText}</span>
        <svg className="ai-model-chip-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path
            d="M3 4.5 6 7.5l3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {levels.length > 0 && (
        <label
          className="ai-effort"
          title={strings.effort + ' · ' + (effort ? effortLabel(effort) : strings.effortDefault)}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M2 11V9m5 2V6m5 5V3" />
          </svg>
          <span aria-hidden>{effort ? effortLabel(effort) : 'Auto'}</span>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path
              d="M2 4l3 3 3-3"
              stroke="currentColor"
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          <select
            aria-label={strings.effort}
            value={effort ?? ''}
            onChange={(e) => changeEffort(e.target.value)}
          >
            <option value="">{strings.effortDefault}</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {effortLabel(level)}
              </option>
            ))}
          </select>
        </label>
      )}
      {open && (
        <div
          ref={popRef}
          className={onyou ? 'ai-model-pop oy-pop' : 'ai-model-pop'}
          role={extraOption ? 'dialog' : 'listbox'}
          aria-label={strings.title}
        >
          {extraOption}
          {onyou?.renderSection(close)}
          {onyou ? (
            onyou.renderOwn(providerList, bridge.openModelSettings ? manage : undefined)
          ) : (
            <>
              {providerList}
              {bridge.openModelSettings && (
                <button type="button" className="ai-model-item ai-model-manage" onClick={manage}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                  </svg>
                  <span className="ai-model-item-text">{strings.manage}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
