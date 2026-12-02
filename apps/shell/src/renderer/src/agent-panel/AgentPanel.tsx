import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import type { AgentFolder, AgentKind, AgentToolKind } from '../../../shared/agent-panel-api'
import { useI18n } from '../locale'
import { agentPanelStrings, withAgent, type AgentPanelStrings } from './agent-panel-strings'
import { setAgentPanelOpen, useAgentPanelOpen } from './agent-panel-store'
import {
  EMPTY_TRANSCRIPT,
  addError,
  addUserMessage,
  answerPermission,
  applyAgentEvent,
  type TranscriptItem,
  type TranscriptState,
} from './agent-transcript'
import './agent-panel.css'

const AGENT_KEY = 'onyou.agentPanel.agent'

function savedAgent(): AgentKind {
  try {
    return localStorage.getItem(AGENT_KEY) === 'codex' ? 'codex' : 'claude'
  } catch {
    return 'claude'
  }
}

function agentName(s: AgentPanelStrings, agent: AgentKind): string {
  return agent === 'claude' ? s.agentClaude : s.agentCodex
}

function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  // ipcRenderer.invoke wraps a main-process throw in "Error invoking remote method '…': Error: …"
  return message.replace(/^Error invoking remote method '[^']*': (?:Error: )?/, '')
}

function ToolIcon({ kind }: { kind: AgentToolKind }): ReactElement {
  const path =
    kind === 'execute'
      ? 'M4 6l4 4-4 4M10 15h6'
      : kind === 'edit'
        ? 'M4 16l1-4 8-8 3 3-8 8-4 1zM11 6l3 3'
        : kind === 'read'
          ? 'M5 3h7l3 3v11H5zM12 3v3h3'
          : kind === 'search' || kind === 'fetch'
            ? 'M9 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM13 13l4 4'
            : 'M10 4v12M4 10h12'
  return (
    <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d={path}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Item({
  item,
  s,
  onAnswer,
}: {
  item: TranscriptItem
  s: AgentPanelStrings
  onAnswer: (requestId: string, allow: boolean) => void
}): ReactElement {
  switch (item.kind) {
    case 'user':
      return <div className="agent-msg agent-msg-user">{item.text}</div>
    case 'assistant':
      return <div className="agent-msg agent-msg-assistant">{item.text}</div>
    case 'tool': {
      const status =
        item.status === 'completed'
          ? s.toolDone
          : item.status === 'failed'
            ? s.toolFailed
            : s.toolRunning
      return (
        <details className={`agent-tool agent-tool-${item.status}`}>
          <summary>
            <span className="agent-tool-icon">
              <ToolIcon kind={item.toolKind} />
            </span>
            <span className="agent-tool-title">{item.title}</span>
            <span className="agent-tool-status">{status}</span>
          </summary>
          {item.detail && <pre className="agent-tool-detail">{item.detail}</pre>}
        </details>
      )
    }
    case 'permission':
      return (
        <div className={`agent-permission agent-permission-${item.state}`} role="group">
          <div className="agent-permission-ask">{s.permissionAsk}</div>
          <div className="agent-permission-title">{item.title}</div>
          {item.detail && <pre className="agent-permission-detail">{item.detail}</pre>}
          {item.state === 'pending' ? (
            <div className="agent-permission-actions">
              <button
                type="button"
                className="agent-btn agent-btn-primary"
                onClick={() => onAnswer(item.id, true)}
              >
                {s.allowOnce}
              </button>
              <button type="button" className="agent-btn" onClick={() => onAnswer(item.id, false)}>
                {s.deny}
              </button>
            </div>
          ) : (
            <div className="agent-permission-outcome">
              {item.state === 'allowed'
                ? s.allowed
                : item.state === 'denied'
                  ? s.denied
                  : s.dropped}
            </div>
          )}
        </div>
      )
    case 'notice':
      return (
        <div className={`agent-notice agent-notice-${item.tone}`}>
          {item.key ? s[item.key] : item.text}
        </div>
      )
  }
}

/**
 * Right-side agent panel. One session at a time: the first message starts
 * the CLI in the chosen folder; changing the agent or the folder, "New chat"
 * and closing the panel end it.
 */
function AgentPanelBody(): ReactElement {
  const { lang } = useI18n()
  const s = agentPanelStrings(lang)
  const api = window.aiOfficeAgent
  const [agent, setAgent] = useState<AgentKind>(savedAgent)
  const [folder, setFolder] = useState<AgentFolder | null>(null)
  const [transcript, setTranscript] = useState<TranscriptState>(EMPTY_TRANSCRIPT)
  const [draft, setDraft] = useState('')
  const sessionRef = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const transcriptRef = useRef(transcript)
  transcriptRef.current = transcript

  const endSession = useCallback(() => {
    const id = sessionRef.current
    sessionRef.current = null
    if (id) void api?.close(id)
  }, [api])

  // events of the current session only; a closed session's late events are dropped
  useEffect(() => {
    if (!api) return
    return api.onEvent((sessionId, event) => {
      if (sessionId !== sessionRef.current) return
      setTranscript((state) => applyAgentEvent(state, event))
    })
  }, [api])

  // the active document's folder, until the conversation has started
  useEffect(() => {
    if (!api) return
    let alive = true
    const refresh = () => {
      if (sessionRef.current || transcriptRef.current.items.length) return
      void api.defaultFolder().then((next) => {
        if (alive && next && !sessionRef.current) setFolder(next)
      })
    }
    refresh()
    const off = window.aiOfficeTabs.onChanged(refresh)
    return () => {
      alive = false
      off()
    }
  }, [api])

  // closing the panel (or the window) ends the session and its process
  useEffect(
    () => () => {
      endSession()
      api?.setComposerFocused(false)
    },
    [api, endSession],
  )

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [transcript.items])

  const reset = () => {
    endSession()
    setTranscript(EMPTY_TRANSCRIPT)
  }

  const chooseAgent = (next: AgentKind) => {
    if (next === agent) return
    reset()
    setAgent(next)
    try {
      localStorage.setItem(AGENT_KEY, next)
    } catch {
      /* storage unavailable: the choice lasts for this panel */
    }
  }

  const chooseFolder = async () => {
    const picked = await api?.pickFolder()
    if (!picked) return
    if (picked.path !== folder?.path) reset()
    setFolder(picked)
  }

  const send = async () => {
    const text = draft.trim()
    if (!api || !text || !folder || transcript.phase !== 'idle') return
    setDraft('')
    setTranscript((state) => addUserMessage(state, text))
    try {
      if (!sessionRef.current) {
        const started = await api.start(agent, folder.path)
        if (!started.ok || !started.sessionId) throw new Error(started.error ?? 'Could not start')
        sessionRef.current = started.sessionId
      }
      await api.prompt(sessionRef.current, text)
    } catch (error) {
      setTranscript((state) => addError(state, errorText(error)))
    }
  }

  const stop = () => {
    const id = sessionRef.current
    if (id) void api?.cancel(id)
  }

  const answer = (requestId: string, allow: boolean) => {
    const id = sessionRef.current
    const result = answerPermission(transcriptRef.current, requestId, allow)
    if (!result.send || !id) return
    setTranscript(result.state)
    void api?.respondPermission(id, requestId, allow)
  }

  const busy = transcript.phase !== 'idle'
  const name = agentName(s, agent)

  return (
    <aside className="agent-panel" aria-label={s.title}>
      <header className="agent-panel-header">
        <span className="agent-panel-title">{s.title}</span>
        <select
          className="agent-select"
          aria-label={s.agentLabel}
          value={agent}
          onChange={(event) => chooseAgent(event.target.value === 'codex' ? 'codex' : 'claude')}
        >
          <option value="claude">{s.agentClaude}</option>
          <option value="codex">{s.agentCodex}</option>
        </select>
        <button
          type="button"
          className="agent-icon-btn"
          title={s.newChat}
          aria-label={s.newChat}
          disabled={!transcript.items.length}
          onClick={reset}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 4v12M4 10h12"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className="agent-icon-btn"
          title={s.close}
          aria-label={s.close}
          onClick={() => setAgentPanelOpen(false)}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      <button
        type="button"
        className="agent-folder"
        title={folder ? `${folder.path}\n${s.changeFolder}` : s.chooseFolder}
        onClick={() => void chooseFolder()}
      >
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M3 6a1 1 0 0 1 1-1h4l2 2h6a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span className="agent-folder-name">{folder ? folder.name : s.chooseFolder}</span>
      </button>
      <div className="agent-list" ref={listRef} aria-live="polite">
        {!transcript.items.length && (
          <p className="agent-intro">
            {folder ? withAgent(agent === 'codex' ? s.introCodex : s.intro, name) : s.noFolder}
          </p>
        )}
        {transcript.items.map((item) => (
          <Item key={`${item.kind}-${item.id}`} item={item} s={s} onAnswer={answer} />
        ))}
        {busy && (
          <div className="agent-progress">
            {transcript.phase === 'starting' ? s.starting : s.working}
          </div>
        )}
      </div>
      <div className="agent-composer">
        <textarea
          className="agent-input"
          rows={3}
          value={draft}
          placeholder={s.placeholder}
          aria-label={s.placeholder}
          disabled={!folder}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => api?.setComposerFocused(true)}
          onBlur={() => {
            // a blur from the window losing focus keeps the flag: the composer
            // is where typing should resume when the window comes back
            if (document.hasFocus()) api?.setComposerFocused(false)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            void send()
          }}
        />
        {busy ? (
          <button type="button" className="agent-btn" onClick={stop}>
            {s.stop}
          </button>
        ) : (
          <button
            type="button"
            className="agent-btn agent-btn-primary"
            disabled={!draft.trim() || !folder}
            onClick={() => void send()}
          >
            {s.send}
          </button>
        )}
      </div>
    </aside>
  )
}

export function AgentPanel(): ReactElement | null {
  const open = useAgentPanelOpen()
  if (!open || !window.aiOfficeAgent) return null
  return <AgentPanelBody />
}

/** Tab strip button that shows or hides the panel. */
export function AgentToggleButton(): ReactElement | null {
  const { lang } = useI18n()
  const open = useAgentPanelOpen()
  if (!window.aiOfficeAgent) return null
  const label = agentPanelStrings(lang).toggle
  return (
    <button
      type="button"
      className={`tab-agent-btn ${open ? 'active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={open}
      onClick={() => setAgentPanelOpen(!open)}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M15 4v16" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M17.5 9h1M17.5 12h1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  )
}
