import { useEffect, useState } from 'react'
import { Home } from './Home'
import { Onboarding } from './Onboarding'
import { SplitFrame } from './SplitFrame'
import { StarPromptCard } from './StarPromptCard'
import { TabBar } from './TabBar'
import { AgentPanel } from './agent-panel/AgentPanel'
import { ChatColumn } from './chat-column/ChatColumn'
import {
  isChatDocument,
  setChatHomeActive,
  showChatColumnForChatTab,
} from './chat-column/chat-column-store'
import { useAgentPanelOpen } from './agent-panel/agent-panel-store'
import { AGENT_PANEL_ENABLED } from '@genoffice/ui/features'

interface AppFrameProps {
  /** resolved before first paint (main.tsx) so home never flashes under the overlay */
  initialOnboardingSeen: boolean
}

export function AppFrame({ initialOnboardingSeen }: AppFrameProps) {
  const [homeActive, setHomeActive] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(!initialOnboardingSeen)
  const [starPromptDocOpens, setStarPromptDocOpens] = useState<number | null>(null)
  const agentOpen = useAgentPanelOpen()

  useEffect(() => {
    const applyTabs = (tabs: Awaited<ReturnType<typeof window.aiOfficeTabs.list>>) => {
      const active = tabs.find((tab) => tab.active)
      const home = !active || active.kind === 'home'
      setHomeActive(home)
      // the conversation shows on Home there, and in the chat column beside documents
      setChatHomeActive(home)
      // a document the chat opened shows the chat beside it again
      const chatTab = (
        tab: { chat?: string; linkedChat?: string; filePath?: string } | undefined,
      ): boolean =>
        !!tab &&
        (tab.chat !== undefined || tab.linkedChat !== undefined || isChatDocument(tab.filePath))
      if (!home && (chatTab(active) || tabs.some((tab) => tab.split && chatTab(tab))))
        showChatColumnForChatTab()
    }
    void window.aiOfficeTabs.list().then(applyTabs)
    return window.aiOfficeTabs.onChanged(applyTabs)
  }, [])

  // The "star us" invitation is decided (and counted as shown) by the main
  // process; ask once per session, and never while onboarding is up — a
  // first-run user can't have met the value threshold anyway.
  useEffect(() => {
    if (showOnboarding) return
    let alive = true
    void window.aiOffice.starPromptShouldShow?.().then((result) => {
      if (alive && result.show) setStarPromptDocOpens(result.docOpens)
    })
    return () => {
      alive = false
    }
  }, [showOnboarding])

  const finishOnboarding = async (): Promise<boolean> => {
    try {
      const persisted = await window.aiOffice.setOnboardingSeen()
      if (!persisted) return false
      setShowOnboarding(false)
      return true
    } catch {
      return false
    }
  }

  return (
    <>
      <div
        className={`app-frame ${AGENT_PANEL_ENABLED && agentOpen && !homeActive ? 'agent-open' : ''} ${homeActive ? 'home-active' : ''}`}
      >
        <TabBar />
        {/* docs/sheets tabs render as WebContentsView children of this window, positioned
         * by the main process to cover this area — only Home paints its own content here. */}
        <div
          className="app-frame-content"
          style={{ visibility: homeActive ? 'visible' : 'hidden' }}
        >
          <Home />
        </div>
        {/* beside the document views: the main process leaves its width free */}
        {AGENT_PANEL_ENABLED && <AgentPanel />}
        {/* Home's conversation at the left edge while documents are on screen */}
        <ChatColumn />
        {/* editor WebContentsViews paint above ALL shell DOM, so the overlay only
         * renders while the home tab is active — it comes back when home does */}
        {showOnboarding && homeActive && <Onboarding onDone={finishOnboarding} />}
        {starPromptDocOpens !== null && !showOnboarding && homeActive && (
          <StarPromptCard
            docOpens={starPromptDocOpens}
            onClose={() => setStarPromptDocOpens(null)}
          />
        )}
      </div>
      {/* split view: divider and focus ring in the gaps between two editor views */}
      <SplitFrame />
    </>
  )
}
