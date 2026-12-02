import { useEffect, useState } from 'react'
import {
  COMPANION_IDS,
  COMPANION_LABELS,
  COMPANION_NAMES,
  COMPANION_NAME_MAX,
  DEFAULT_COMPANION_PREFS,
  Companion,
  Dropdown,
  cleanCompanionName,
  normalizeCompanionPrefs,
  type CompanionId,
  type CompanionMotion,
  type CompanionPrefs,
} from '@genoffice/ui'
import type { Lang } from '@genoffice/i18n'
import './companion-picker.css'

/** The companion part of the shared AI panel preferences, saved through the shell */
export function useShellCompanion(): [CompanionPrefs, (next: CompanionPrefs) => void] {
  const [prefs, setPrefs] = useState<CompanionPrefs>(DEFAULT_COMPANION_PREFS)
  useEffect(() => {
    let alive = true
    void window.aiOffice
      ?.getAiPanelPrefs?.()
      .then((all) => {
        if (alive) setPrefs(normalizeCompanionPrefs(all.companion))
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  const update = (next: CompanionPrefs) => {
    setPrefs(next)
    void window.aiOffice
      ?.setAiPanelPrefs?.({ companion: next })
      .then((all) => setPrefs(normalizeCompanionPrefs(all.companion)))
      .catch(() => undefined)
  }
  return [prefs, update]
}

/** Three characters as toggle buttons; the picked one is pressed */
export function CompanionChoices({
  lang,
  value,
  onPick,
  size = 72,
  still = false,
  showPersona = true,
  className = '',
}: {
  readonly lang: Lang
  readonly value: CompanionId
  readonly onPick: (id: CompanionId) => void
  readonly size?: number
  readonly still?: boolean
  readonly showPersona?: boolean
  readonly className?: string
}) {
  const labels = COMPANION_LABELS[lang]
  return (
    <div className={`companion-choices ${className}`.trim()} role="group">
      {COMPANION_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`companion-choice${id === value ? ' selected' : ''}`}
          aria-pressed={id === value}
          onClick={() => onPick(id)}
        >
          <Companion character={id} state="idle" size={size} still={still} />
          <span className="companion-choice-name">{COMPANION_NAMES[id]}</span>
          {showPersona && <span className="companion-choice-persona">{labels.persona[id]}</span>}
        </button>
      ))}
    </div>
  )
}

/**
 * Custom-name field: edits locally and saves on blur or Enter (not per
 * keystroke); an empty field means the character's own name.
 */
export function CompanionNameInput({
  id,
  prefs,
  onCommit,
  className,
  ariaLabel,
}: {
  readonly id?: string
  readonly prefs: CompanionPrefs
  readonly onCommit: (name: string) => void
  readonly className?: string
  readonly ariaLabel?: string
}) {
  const [draft, setDraft] = useState(prefs.name)
  useEffect(() => setDraft(prefs.name), [prefs.name])
  const commit = () => {
    const name = cleanCompanionName(draft)
    setDraft(name)
    if (name !== prefs.name) onCommit(name)
  }
  return (
    <input
      id={id}
      className={className}
      type="text"
      value={draft}
      maxLength={COMPANION_NAME_MAX * 2}
      placeholder={COMPANION_NAMES[prefs.id]}
      aria-label={ariaLabel}
      spellCheck={false}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) commit()
      }}
    />
  )
}

/** Settings › General › Companion: character, name and motion mode */
export function CompanionSettings({
  lang,
  prefs: raw,
  onChange,
}: {
  readonly lang: Lang
  /** may be missing from a stale or partial payload; defaults fill it */
  readonly prefs: CompanionPrefs | undefined
  readonly onChange: (next: CompanionPrefs) => void
}) {
  const prefs = normalizeCompanionPrefs(raw)
  const labels = COMPANION_LABELS[lang]
  const motions: { value: CompanionMotion; label: string }[] = [
    { value: 'animated', label: labels.motionAnimated },
    { value: 'still', label: labels.motionStill },
    { value: 'hidden', label: labels.motionHidden },
  ]
  return (
    <>
      <h4 className="set-pane-subtitle">{labels.settingsGroup}</h4>
      <div className="set-field">
        <div className="set-field-text">
          <div className="set-field-label">{labels.settingsCharacter}</div>
        </div>
        <CompanionChoices
          lang={lang}
          value={prefs.id}
          size={40}
          still
          showPersona={false}
          className="companion-choices-compact"
          onPick={(id) => onChange({ ...prefs, id })}
        />
      </div>
      <div className="set-field">
        <div className="set-field-text">
          <div className="set-field-stack">
            <label className="set-field-label" htmlFor="set-companion-name">
              {labels.settingsName}
            </label>
            <div className="set-field-desc">{labels.settingsNameDesc}</div>
          </div>
        </div>
        <CompanionNameInput
          id="set-companion-name"
          className="set-input"
          prefs={prefs}
          onCommit={(name) => onChange({ ...prefs, name })}
        />
      </div>
      <div className="set-field">
        <div className="set-field-text">
          <div className="set-field-stack">
            <div className="set-field-label">{labels.settingsMotion}</div>
            <div className="set-field-desc">{labels.motionDesc}</div>
          </div>
        </div>
        <Dropdown
          className="set-dd"
          value={prefs.motion}
          ariaLabel={labels.settingsMotion}
          options={motions}
          onPick={(motion) => onChange({ ...prefs, motion: motion as CompanionMotion })}
        />
      </div>
    </>
  )
}
