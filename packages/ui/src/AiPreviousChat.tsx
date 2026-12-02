import React, { useEffect, useState } from 'react'
import { Markdown } from './Markdown'
import type { AiPreviousChatLabels } from './strings-ai-previous-chat'

/** The ids of a conversation kept for an earlier file at this path. */
export interface PreviousChatRef {
  readonly projectId: string
  readonly chatId: string
}

/** The set-aside conversation named by a resolveChat / rebindChat result, if any. */
export function previousChatOf(
  ids: { readonly projectId: string; readonly previousChatId?: string } | null | undefined,
): PreviousChatRef | null {
  return ids?.previousChatId ? { projectId: ids.projectId, chatId: ids.previousChatId } : null
}

/** What the panel needs from a stored message to show it. */
export interface PreviousChatMessage {
  readonly role: 'user' | 'assistant'
  readonly text: string
}

/**
 * The one line an editor's AI panel shows when the file's path kept a
 * conversation from an earlier file: the old file was deleted or moved away
 * outside the app and a different one appeared at the same path, so the file
 * open now has a chat of its own and the old one was set aside, not deleted.
 *
 * "Show" reads the old transcript and paints it, read-only, above the current
 * chat with the panel's own message classes. It is never handed to the model:
 * it belongs to another document.
 */
export function AiPreviousChat({
  chat,
  labels,
  load,
}: {
  /** null when there is nothing set aside for this path */
  readonly chat: PreviousChatRef | null
  readonly labels: AiPreviousChatLabels
  readonly load: (chat: PreviousChatRef) => Promise<readonly PreviousChatMessage[]>
}): React.JSX.Element | null {
  const [messages, setMessages] = useState<readonly PreviousChatMessage[] | null>(null)
  const [open, setOpen] = useState(false)
  const chatId = chat?.chatId

  useEffect(() => {
    setMessages(null)
    setOpen(false)
  }, [chatId])

  if (!chat) return null

  const toggle = () => {
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    if (messages) return
    void load(chat)
      .then((loaded) => setMessages(loaded))
      .catch(() => setMessages([]))
  }

  return (
    <>
      <div className="ai-previous-chat" role="note">
        <span className="ai-previous-chat-text">{labels.notice}</span>
        <button
          type="button"
          className="ai-previous-chat-toggle"
          aria-expanded={open}
          onClick={toggle}
        >
          {open ? labels.hide : labels.show}
        </button>
      </div>
      {open && messages && (
        <>
          {messages.map((message, i) => (
            <div key={`p${i}`} className={`ai-msg ai-msg-${message.role} ai-msg-historic`}>
              {message.text && (
                <div dir="auto">
                  <Markdown text={message.text} />
                </div>
              )}
            </div>
          ))}
          <div className="ai-previous-chat-note">{labels.shownNote}</div>
        </>
      )}
    </>
  )
}
