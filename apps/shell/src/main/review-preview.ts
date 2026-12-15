import type { IpcMainEvent, WebContents } from 'electron'
import {
  CHAT_COLUMN_BRIDGE_CHANNELS as channels,
  REVIEW_LIMIT,
  REVIEW_CHARS,
  type ReviewPreview,
} from '@genoffice/ui/chat-column-bridge'

let sequence = 0

function valid(value: unknown): value is ReviewPreview {
  const p = value as ReviewPreview | null
  return (
    !!p &&
    typeof p.limited === 'boolean' &&
    Array.isArray(p.changes) &&
    p.changes.length > 0 &&
    p.changes.length <= REVIEW_LIMIT &&
    p.changes.every(
      (c) =>
        c &&
        [c.location, c.before, c.after].every(
          (field) => typeof field === 'string' && field.length <= REVIEW_CHARS,
        ),
    )
  )
}

/** Only the requested tab's main frame can supply this ephemeral preview. */
export function readReviewPreview(editor: WebContents): Promise<ReviewPreview | null> {
  if (editor.isDestroyed()) return Promise.resolve(null)
  const id = ++sequence
  const ipc = editor.ipc
  return new Promise((resolve) => {
    const finish = (value: unknown) => {
      clearTimeout(timer)
      ipc.off(channels.result, reply)
      editor.off('destroyed', closed)
      resolve(valid(value) ? value : null)
    }
    const closed = () => finish(null)
    const reply = (event: IpcMainEvent, request: unknown, data: unknown) => {
      if (request === id && event.sender === editor && event.senderFrame === editor.mainFrame)
        finish(data)
    }
    const timer = setTimeout(closed, 3000)
    editor.once('destroyed', closed)
    ipc.on(channels.result, reply)
    try {
      editor.send(channels.preview, id)
    } catch {
      closed()
    }
  })
}
