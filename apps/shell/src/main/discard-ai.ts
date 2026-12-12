import type { IpcMainEvent, WebContents } from 'electron'

let sequence = 0
const pending = new WeakSet<WebContents>()

/** Listen only to the editor that received the request, never another tab. */
export async function discardAiChanges(editor: WebContents): Promise<boolean> {
  if (editor.isDestroyed() || pending.has(editor)) return false
  const id = ++sequence
  const ipc = editor.ipc
  pending.add(editor)
  return new Promise<boolean>((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timer)
      ipc.off('review:discard-ai-result', reply)
      editor.off('destroyed', closed)
      pending.delete(editor)
      resolve(ok)
    }
    const closed = () => finish(false)
    const reply = (event: IpcMainEvent, request: unknown, ok: unknown) => {
      if (request === id && event.sender === editor && event.senderFrame === editor.mainFrame)
        finish(ok === true)
    }
    const timer = setTimeout(closed, 10000)
    editor.once('destroyed', closed)
    ipc.on('review:discard-ai-result', reply)
    try {
      editor.send('review:discard-ai', id)
    } catch {
      closed()
    }
  })
}
