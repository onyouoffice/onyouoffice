/**
 * Where dictation turns speech into text: the engine choice (on this device, an online
 * service with the user's own API key, or Onyou credits while that service is on) and the
 * online service's and Onyou's settings.
 *
 * Keys are write-only from here: a typed key goes to the shell main process through the
 * voice bridge, and the status that comes back says only whether a key is set, where it
 * comes from (saved for voice, or reused from the AI settings) and its last four characters.
 */
import { useEffect, useState, type KeyboardEvent } from 'react'
import type { Lang } from '@genoffice/i18n'
import { voiceT, type VoiceStringKey } from './strings-voice'
import type { VoiceApiProviderView, VoiceBridge, VoiceEngineId, VoiceStatus } from './voice-bridge'

/** the choices in the order the settings show them: free first, credits last */
const ENGINE_ORDER: readonly VoiceEngineId[] = ['local', 'api', 'onyou']

const ENGINE_LABEL: Record<VoiceEngineId, { label: VoiceStringKey; hint: VoiceStringKey }> = {
  local: { label: 'engineLocal', hint: 'engineLocalHint' },
  api: { label: 'engineApi', hint: 'engineApiHint' },
  onyou: { label: 'engineOnyou', hint: 'engineOnyouHint' },
}

/** the name the Onyou engine goes by in messages */
const ONYOU_NAME = 'Onyou'

/** the online service the status has selected */
export function selectedApiProvider(status: VoiceStatus): VoiceApiProviderView | null {
  return status.api.providers.find((p) => p.id === status.api.provider) ?? null
}

/** the service's name in messages; the custom server goes by its host name */
export function apiProviderName(lang: Lang, status: VoiceStatus | null): string {
  if (!status) return ''
  if (status.engine === 'onyou') return ONYOU_NAME
  const provider = selectedApiProvider(status)
  if (!provider) return ''
  if (provider.needsBaseUrl) {
    try {
      return new URL(status.api.baseUrl).hostname || voiceT(lang, 'providerCustom')
    } catch {
      return voiceT(lang, 'providerCustom')
    }
  }
  return provider.label
}

/** why the online service cannot run yet, or null when it can */
export function apiNotReady(status: VoiceStatus): 'errNoKey' | 'errNoUrl' | null {
  const provider = selectedApiProvider(status)
  if (!provider) return 'errNoKey'
  if (provider.needsBaseUrl && !status.api.baseUrl) return 'errNoUrl'
  if (!provider.hasKey && !provider.keyOptional) return 'errNoKey'
  return null
}

export function VoiceEngineSwitch({
  lang,
  status,
  onChange,
}: {
  readonly lang: Lang
  readonly status: VoiceStatus
  readonly onChange: (engine: VoiceEngineId) => void
}) {
  const engines = ENGINE_ORDER.filter((e) => status.engines.includes(e))
  if (engines.length < 2) return null
  return (
    <div className="voice-engine" role="radiogroup" aria-label={voiceT(lang, 'engineLabel')}>
      {engines.map((engine) => {
        const checked = status.engine === engine
        return (
          <button
            key={engine}
            type="button"
            role="radio"
            aria-checked={checked}
            className={`voice-engine-option${checked ? ' selected' : ''}`}
            onClick={() => {
              if (!checked) onChange(engine)
            }}
          >
            <span className="voice-engine-radio" aria-hidden />
            <span className="voice-engine-text">
              <span className="voice-engine-label">{voiceT(lang, ENGINE_LABEL[engine].label)}</span>
              <span className="voice-engine-hint">{voiceT(lang, ENGINE_LABEL[engine].hint)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

const onEnter = (commit: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    commit()
  }
}

function ApiProviderFields({
  lang,
  status,
  provider,
  bridge,
  onStatus,
}: {
  readonly lang: Lang
  readonly status: VoiceStatus
  readonly provider: VoiceApiProviderView
  readonly bridge: VoiceBridge
  readonly onStatus: (status: VoiceStatus) => void
}) {
  // main stores the service default as '': the field shows the real model either way
  const effectiveModel = (saved: string) => saved || provider.defaultModel
  const [model, setModel] = useState(effectiveModel(status.api.model))
  const [baseUrl, setBaseUrl] = useState(status.api.baseUrl)
  const [key, setKey] = useState('')
  const [editingKey, setEditingKey] = useState(false)
  useEffect(
    () => setModel(status.api.model || provider.defaultModel),
    [status.api.model, provider.defaultModel],
  )
  useEffect(() => setBaseUrl(status.api.baseUrl), [status.api.baseUrl])

  // main refuses an invalid value and answers with what it kept: show that, not the draft
  const commitModel = () => {
    const typed = model.trim()
    // an emptied field goes back to the service default
    if (!typed) {
      setModel(effectiveModel(status.api.model))
      if (!status.api.model) return
    } else if (typed === effectiveModel(status.api.model)) return
    void bridge.setApiConfig({ model: typed }).then((next) => {
      setModel(effectiveModel(next.api.model))
      onStatus(next)
    })
  }
  const commitBaseUrl = () => {
    if (baseUrl.trim() === status.api.baseUrl) return
    void bridge.setApiConfig({ baseUrl }).then((next) => {
      setBaseUrl(next.api.baseUrl)
      onStatus(next)
    })
  }
  const saveKey = () => {
    if (!key.trim()) return
    void bridge.setApiKey(provider.id, key).then((next) => {
      setKey('')
      setEditingKey(false)
      onStatus(next)
    })
  }
  const hint = provider.keyHint ? `••••${provider.keyHint}` : ''
  const showKeyInput = editingKey || provider.keySource === null
  const listId = `voice-api-models-${provider.id}`

  return (
    <>
      {provider.needsBaseUrl && (
        <label className="voice-field">
          <span className="voice-field-label">{voiceT(lang, 'apiBaseUrl')}</span>
          <input
            className="voice-input"
            type="url"
            dir="ltr"
            spellCheck={false}
            placeholder="https://example.com/v1"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            onBlur={commitBaseUrl}
            onKeyDown={onEnter(commitBaseUrl)}
          />
        </label>
      )}
      <label className="voice-field">
        <span className="voice-field-label">{voiceT(lang, 'apiModel')}</span>
        <input
          className="voice-input"
          dir="ltr"
          spellCheck={false}
          list={provider.suggestedModels.length ? listId : undefined}
          placeholder={provider.defaultModel}
          value={model}
          onChange={(e) => setModel(e.target.value)}
          onBlur={commitModel}
          onKeyDown={onEnter(commitModel)}
        />
        {provider.suggestedModels.length > 0 && (
          <datalist id={listId}>
            {provider.suggestedModels.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        )}
      </label>
      {provider.keySource === 'voice' && !editingKey && (
        <div className="voice-field">
          <span className="voice-field-label">{voiceT(lang, 'apiKey')}</span>
          <span className="voice-key-state">
            <span className="voice-key-saved" dir="auto">
              {hint ? voiceT(lang, 'apiKeySavedHint', { hint }) : voiceT(lang, 'apiKeySaved')}
            </span>
            <button type="button" className="voice-link-btn" onClick={() => setEditingKey(true)}>
              {voiceT(lang, 'apiKeyChange')}
            </button>
            <button
              type="button"
              className="voice-link-btn"
              onClick={() => void bridge.setApiKey(provider.id, '').then(onStatus)}
            >
              {voiceT(lang, 'apiKeyRemove')}
            </button>
          </span>
        </div>
      )}
      {provider.keySource === 'ai-settings' && !editingKey && (
        <div className="voice-field">
          <span className="voice-field-label">{voiceT(lang, 'apiKey')}</span>
          <span className="voice-key-state">
            <span className="voice-key-saved">
              {voiceT(lang, 'apiKeyFromAi')}
              {hint && <span dir="ltr"> {hint}</span>}
            </span>
            <button type="button" className="voice-link-btn" onClick={() => setEditingKey(true)}>
              {voiceT(lang, 'apiKeyUseOther')}
            </button>
          </span>
        </div>
      )}
      {showKeyInput && (
        <label className="voice-field">
          <span className="voice-field-label">{voiceT(lang, 'apiKey')}</span>
          <span className="voice-field-row">
            <input
              className="voice-input"
              type="password"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder={
                provider.keyOptional ? voiceT(lang, 'apiKeyOptional') : provider.keyPlaceholder
              }
              value={key}
              onChange={(e) => setKey(e.target.value)}
              onKeyDown={onEnter(saveKey)}
            />
            <button
              type="button"
              className="voice-text-btn primary"
              disabled={!key.trim()}
              onClick={saveKey}
            >
              {voiceT(lang, 'apiKeySave')}
            </button>
            {editingKey && (
              <button
                type="button"
                className="voice-text-btn"
                onClick={() => {
                  setKey('')
                  setEditingKey(false)
                }}
              >
                {voiceT(lang, 'cancel')}
              </button>
            )}
          </span>
          {provider.keySource === null && provider.reusesAiKey && (
            <span className="voice-key-state">{voiceT(lang, 'apiKeyReuseNote')}</span>
          )}
        </label>
      )}
    </>
  )
}

/** The online service settings: which service, its model, server address and key. */
export function ApiTranscriptionSettings({
  lang,
  status,
  bridge,
  onStatus,
}: {
  readonly lang: Lang
  readonly status: VoiceStatus
  readonly bridge: VoiceBridge
  readonly onStatus: (status: VoiceStatus) => void
}) {
  const provider = selectedApiProvider(status)
  return (
    <div className="voice-api">
      <p className="ai-voice-pop-body">
        {voiceT(lang, 'apiBody', { provider: apiProviderName(lang, status) })}
      </p>
      <label className="voice-field">
        <span className="voice-field-label">{voiceT(lang, 'apiService')}</span>
        <select
          className="voice-input"
          value={status.api.provider}
          onChange={(e) => void bridge.setApiConfig({ provider: e.target.value }).then(onStatus)}
        >
          {status.api.providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label || voiceT(lang, 'providerCustom')}
            </option>
          ))}
        </select>
      </label>
      {provider && (
        <ApiProviderFields
          key={provider.id}
          lang={lang}
          status={status}
          provider={provider}
          bridge={bridge}
          onStatus={onStatus}
        />
      )}
    </div>
  )
}

/** The Onyou credits choice: what it costs, and a sign-in prompt while signed out. */
export function OnyouTranscriptionSettings({
  lang,
  status,
  onSignIn,
}: {
  readonly lang: Lang
  readonly status: VoiceStatus
  readonly onSignIn?: (() => void) | undefined
}) {
  const signedIn = status.onyou?.signedIn === true
  return (
    <div className="voice-api">
      <p className="ai-voice-pop-body">{voiceT(lang, 'onyouBody')}</p>
      {!signedIn && (
        <span className="voice-key-state">
          {voiceT(lang, onSignIn ? 'onyouSignedOut' : 'onyouSignInSettings')}
          {onSignIn && (
            <button type="button" className="voice-text-btn primary" onClick={onSignIn}>
              {voiceT(lang, 'onyouSignIn')}
            </button>
          )}
        </span>
      )}
    </div>
  )
}
