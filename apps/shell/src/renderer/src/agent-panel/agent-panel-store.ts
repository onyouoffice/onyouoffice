import { useSyncExternalStore } from 'react'
import { AGENT_PANEL_ENABLED } from '@genoffice/ui/features'
import type { AgentPanelApi } from '../../../shared/agent-panel-api'

declare global {
  interface Window {
    aiOfficeAgent?: AgentPanelApi
  }
}

/** Whether the agent side panel is open in this window (one panel per shell window). */
let open = false
const listeners = new Set<() => void>()

// a reloaded shell starts with the panel closed; release any width the main
// process still reserves for the panel of the previous page
window.aiOfficeAgent?.setPanelOpen(false)

export function isAgentPanelOpen(): boolean {
  return open
}

export function setAgentPanelOpen(next: boolean): void {
  // hidden in this build (AGENT_PANEL_ENABLED): every request to open it is a no-op
  if (next && !AGENT_PANEL_ENABLED) return
  if (open === next) return
  open = next
  window.aiOfficeAgent?.setPanelOpen(next)
  for (const listener of listeners) listener()
}

export function toggleAgentPanel(): void {
  setAgentPanelOpen(!open)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAgentPanelOpen(): boolean {
  return useSyncExternalStore(subscribe, isAgentPanelOpen)
}
