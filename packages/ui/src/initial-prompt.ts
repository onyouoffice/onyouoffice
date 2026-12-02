import { useEffect, useRef } from 'react'

/**
 * The editor side of the Home composer hand-off: the shell keeps the user's
 * request for this view until it is taken (once); see the shell's
 * shared/initial-prompt-api.ts. Each editor's preload exposes these two calls.
 */
export interface InitialPromptSource {
  /** the request queued for this view, consumed; null when none */
  takeInitialPrompt?: () => Promise<string | null>
  /** the shell queued a request for this view (a pre-booted view is long mounted by then) */
  onInitialPromptAvailable?: (handler: () => void) => () => void
}

export interface InitialPromptGate {
  /** the editor and its AI panel can run a request now (document loaded, settings read) */
  setReady(ready: boolean): void
  dispose(): void
}

/**
 * Takes the queued request only while the editor is ready (so a reload before
 * that leaves it in the shell's store) and delivers each request exactly once.
 * A signal that arrives before the editor is ready is answered by the take
 * that becoming ready performs; a take that lands after the editor went
 * un-ready again is held until it is ready.
 */
export function createInitialPromptGate(
  source: InitialPromptSource | undefined,
  deliver: (text: string) => void,
): InitialPromptGate {
  let ready = false
  let disposed = false
  let taking = false
  let again = false
  const held: string[] = []

  const flush = (): void => {
    while (ready && !disposed && held.length > 0) deliver(held.shift()!)
  }

  const pull = (): void => {
    if (disposed || !ready || !source?.takeInitialPrompt) return
    if (taking) {
      again = true
      return
    }
    taking = true
    source
      .takeInitialPrompt()
      .catch(() => null)
      .then((text) => {
        taking = false
        if (disposed) return
        const trimmed = typeof text === 'string' ? text.trim() : ''
        if (trimmed) held.push(trimmed)
        flush()
        if (again) {
          again = false
          pull()
        }
      })
  }

  const off = source?.onInitialPromptAvailable?.(pull)

  return {
    setReady(next) {
      if (disposed || next === ready) return
      ready = next
      if (!ready) return
      flush()
      pull()
    },
    dispose() {
      disposed = true
      held.length = 0
      off?.()
    },
  }
}

/**
 * React wrapper: `deliver` runs the request through the panel's own send path
 * (open the panel, auto-run preset). `ready` must already cover everything the
 * send needs, because the request runs as soon as both are true.
 */
export function useInitialPrompt(
  source: InitialPromptSource | undefined,
  ready: boolean,
  deliver: (text: string) => void,
): void {
  const deliverRef = useRef(deliver)
  deliverRef.current = deliver
  const readyRef = useRef(ready)
  readyRef.current = ready
  const gateRef = useRef<InitialPromptGate | null>(null)

  useEffect(() => {
    const gate = createInitialPromptGate(source, (text) => deliverRef.current(text))
    gateRef.current = gate
    gate.setReady(readyRef.current)
    return () => {
      gate.dispose()
      if (gateRef.current === gate) gateRef.current = null
    }
  }, [source])

  useEffect(() => {
    gateRef.current?.setReady(ready)
  }, [ready])
}
