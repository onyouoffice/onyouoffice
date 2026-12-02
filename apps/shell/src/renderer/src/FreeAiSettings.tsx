// Settings › AI Model pieces for the free ways to connect an AI:
// "Sign in with OpenRouter" (and its free-models filter) and the local AI
// (Ollama, LM Studio) detected on this computer. The state they change goes
// through the pane's normal draft + Save path; only the OpenRouter key is
// written by the main process, since it never passes through the renderer form.
import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { Dropdown } from '@genoffice/ui'
import {
  LOCAL_AI_SERVERS,
  type AiSettings,
  type LocalAiKind,
  type LocalAiServer,
} from '@genoffice/ai-provider/browser'
import { useI18n } from './locale'
import { FREE_AI_STRINGS, withName, type FreeAiStrings } from './strings-free-ai'

function useFreeAiStrings(): FreeAiStrings {
  const { lang } = useI18n()
  return FREE_AI_STRINGS[lang] ?? FREE_AI_STRINGS.en
}

/**
 * The stored OpenRouter key folded into an unsaved draft. The pane stops
 * re-reading the settings file while it has edits, so without this a later
 * Save would write the draft's old (empty) key over the one sign-in stored.
 */
export function withStoredOpenRouterKey(draft: AiSettings, stored: AiSettings): AiSettings {
  const key = stored.providers.openrouter?.apiKey ?? ''
  if (!key) return draft
  const current = draft.providers.openrouter ?? stored.providers.openrouter!
  return { ...draft, providers: { ...draft.providers, openrouter: { ...current, apiKey: key } } }
}

type SignInState = 'idle' | 'waiting' | 'ok' | 'failed' | 'timeout'

/** "Sign in with OpenRouter": the browser flow runs in the main process; the key never reaches here. */
export function OpenRouterSignIn({
  onSignedIn,
}: {
  onSignedIn: (stored: AiSettings) => void
}): ReactElement {
  const s = useFreeAiStrings()
  const [state, setState] = useState<SignInState>('idle')
  const api = window.aiOffice
  const start = () => {
    setState('waiting')
    void api
      .signInWithOpenRouter({ useFree: false })
      .then(async (result) => {
        if (result.ok) {
          setState('ok')
          const stored = await api.getAiSettings().catch(() => null)
          if (stored) onSignedIn(stored)
        } else {
          setState(
            result.code === 'cancelled' ? 'idle' : result.code === 'timeout' ? 'timeout' : 'failed',
          )
        }
      })
      .catch(() => setState('failed'))
  }
  const message =
    state === 'waiting'
      ? s.orWaiting
      : state === 'ok'
        ? s.orSignedIn
        : state === 'failed'
          ? s.orFailed
          : state === 'timeout'
            ? s.orTimeout
            : s.orHint
  return (
    <div className="set-field">
      <div className="set-field-text">
        <div className="set-field-stack">
          <div className="set-field-label">OpenRouter</div>
          <div className="set-field-desc" role="status">
            {message}
          </div>
        </div>
      </div>
      <div className="set-ai-endpoint-row">
        {state === 'waiting' ? (
          <button
            className="set-btn"
            type="button"
            onClick={() => void api.cancelOpenRouterSignIn?.()}
          >
            {s.orCancel}
          </button>
        ) : (
          <button className="set-btn" type="button" onClick={start}>
            {s.orSignIn}
          </button>
        )}
      </div>
    </div>
  )
}

/** The OpenRouter picker's "Free models only" switch. */
export function FreeModelsSwitch({
  on,
  onChange,
}: {
  on: boolean
  onChange: (on: boolean) => void
}): ReactElement {
  const s = useFreeAiStrings()
  return (
    <div className="set-field">
      <div className="set-field-text">
        <div className="set-field-label">{s.freeOnly}</div>
      </div>
      <button
        className="set-switch"
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={s.freeOnly}
        onClick={() => onChange(!on)}
      />
    </div>
  )
}

/** One running server's model picker and its Use button. */
function LocalServerRow({
  server,
  onUse,
}: {
  server: LocalAiServer
  onUse: (server: LocalAiServer, model: string) => void
}): ReactElement {
  const s = useFreeAiStrings()
  const name = LOCAL_AI_SERVERS[server.kind].name
  const [model, setModel] = useState(server.models[0] ?? '')
  if (server.models.length === 0) {
    return <div className="set-field-desc">{withName(s.localNoModels, name)}</div>
  }
  return (
    <div className="set-ai-endpoint-row">
      <span className="set-field-label">{name}</span>
      <Dropdown
        className="set-dd"
        value={model}
        ariaLabel={name}
        options={server.models.map((m) => ({ value: m, label: m }))}
        onPick={setModel}
      />
      <button
        className="set-btn"
        type="button"
        disabled={!model}
        onClick={() => onUse(server, model)}
      >
        {s.localUse}
      </button>
    </div>
  )
}

/**
 * Local AI on this computer, shown with the Custom provider. Probes only the
 * two fixed loopback ports, on open and on "Check again"; nothing is contacted
 * while another provider is selected.
 */
export function LocalAiPanel({
  onUse,
}: {
  onUse: (server: LocalAiServer, model: string) => void
}): ReactElement {
  const s = useFreeAiStrings()
  const [servers, setServers] = useState<LocalAiServer[] | null>(null)
  const scan = useCallback(() => {
    setServers(null)
    const probe = window.aiOffice.getLocalModels
    if (!probe) {
      setServers([])
      return
    }
    void probe()
      .then((d) => setServers(d.servers))
      .catch(() => setServers([]))
  }, [])
  useEffect(scan, [scan])
  const running = (servers ?? []).filter((server) => server.running)
  const download = (kind: LocalAiKind) => void window.aiOffice.openLocalAiDownload?.(kind)
  return (
    <div className="set-field set-ai-profile-field">
      <div className="set-field-text">
        <div className="set-field-stack">
          <div className="set-field-label">{s.localTitle}</div>
          <div className="set-field-desc">
            {servers !== null && running.length === 0 ? s.localNone : s.localHint}
          </div>
        </div>
      </div>
      <div className="set-ai-local">
        {running.map((server) => (
          <LocalServerRow key={server.kind} server={server} onUse={onUse} />
        ))}
        <div className="set-ai-endpoint-row">
          {servers !== null &&
            (Object.keys(LOCAL_AI_SERVERS) as LocalAiKind[])
              .filter((kind) => !running.some((server) => server.kind === kind))
              .map((kind) => (
                <button key={kind} className="set-btn" type="button" onClick={() => download(kind)}>
                  {withName(s.getApp, LOCAL_AI_SERVERS[kind].name)}
                </button>
              ))}
          <button className="set-btn" type="button" disabled={servers === null} onClick={scan}>
            {s.localScan}
          </button>
        </div>
      </div>
    </div>
  )
}
