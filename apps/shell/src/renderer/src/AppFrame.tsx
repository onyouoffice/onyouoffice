import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Home } from './Home'
import { Onboarding } from './Onboarding'
import { SplitFrame } from './SplitFrame'
import { StarPromptCard } from './StarPromptCard'
import { TabBar } from './TabBar'
import { AgentPanel } from './agent-panel/AgentPanel'
import { ChatColumn } from './chat-column/ChatColumn'
import {
  chatColumnState,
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
  // undefined: not yet requested. null: declined or not eligible this session.
  const [starPromptDocOpens, setStarPromptDocOpens] = useState<number | null>()
  const [roomForStar, setRoomForStar] = useState(false)
  const agentOpen = useAgentPanelOpen()

  useEffect(() => {
    type Tabs = Awaited<ReturnType<typeof window.aiOfficeTabs.list>>
    let last: 'home' | 'sheet' | 'other' | undefined
    let transition: ViewTransition | undefined
    let revision = 0
    const applyTabs = (tabs: Tabs) => {
      const active = tabs.find((tab) => tab.active)
      const home = !active || active.kind === 'home' || active.preparingSheet === true
      const chatTab = (tab?: Tabs[number]): boolean =>
        !!tab &&
        (tab.chat !== undefined || tab.linkedChat !== undefined || isChatDocument(tab.filePath))
      if (
        active &&
        active.kind !== 'home' &&
        (chatTab(active) || tabs.some((tab) => tab.split && chatTab(tab)))
      )
        showChatColumnForChatTab()
      const next = home ? 'home' : active?.kind === 'sheets' && !active.split ? 'sheet' : 'other'
      if (next === last) return
      const slide = (last === 'home' && next === 'sheet') || (last === 'sheet' && next === 'home')
      last = next
      const current = ++revision
      const commit = () => {
        if (current !== revision) return
        setHomeActive(home)
        setChatHomeActive(home)
      }
      transition?.skipTransition()
      transition = undefined
      if (
        slide &&
        chatColumnState().open &&
        document.startViewTransition &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        // Capture the old layout before the same live chat host moves to its new slot.
        transition = document.startViewTransition(() => flushSync(commit))
        // Switching tabs again may skip a pending transition before its first frame.
        void transition.ready.catch(() => {})
      } else {
        commit()
      }
    }
    let current = true
    void window.aiOfficeTabs.list().then((tabs) => {
      if (current && last === undefined) applyTabs(tabs)
    })
    const off = window.aiOfficeTabs.onChanged(applyTabs)
    return () => {
      current = false
      revision++
      transition?.skipTransition()
      off()
    }
  }, [])

  // The main process counts the invitation when queried. Wait for a Home
  // window where the card leaves the quick-create and setup actions clear.
  useEffect(() => {
    const room = window.matchMedia('(min-width: 960px) and (min-height: 720px)')
    const sync = () => setRoomForStar(room.matches)
    sync()
    room.addEventListener('change', sync)
    return () => room.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (showOnboarding || !homeActive || !roomForStar || starPromptDocOpens !== undefined) return
    let alive = true
    void window.aiOffice.starPromptShouldShow?.().then((result) => {
      if (alive) setStarPromptDocOpens(result.show ? result.docOpens : null)
    })
    return () => {
      alive = false
    }
  }, [showOnboarding, homeActive, roomForStar, starPromptDocOpens])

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
        {starPromptDocOpens != null && roomForStar && !showOnboarding && homeActive && (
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
