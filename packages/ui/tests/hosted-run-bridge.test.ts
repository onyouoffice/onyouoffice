import { describe, expect, it } from 'vitest'
import { createHostedRunBridge, HOSTED_RUN_BRIDGE_CHANNELS as C } from '../src/hosted-run-bridge'

function fakeIpc(takeResult: unknown = null) {
  const listeners = new Map<string, Set<(event: unknown, ...args: unknown[]) => void>>()
  const sent: Array<[string, unknown]> = []
  const ipc = {
    invoke: async (channel: string) => (channel === C.take ? takeResult : undefined),
    send: (channel: string, payload: unknown) => sent.push([channel, payload]),
    on: (channel: string, listener: (event: unknown, ...args: unknown[]) => void) => {
      const set = listeners.get(channel) ?? new Set()
      set.add(listener)
      listeners.set(channel, set)
    },
    removeListener: (channel: string, listener: (event: unknown, ...args: unknown[]) => void) => {
      listeners.get(channel)?.delete(listener)
    },
  }
  const emit = (channel: string, ...args: unknown[]) => {
    for (const l of listeners.get(channel) ?? []) l({}, ...args)
  }
  return { ipc, emit, sent, listeners }
}

describe('createHostedRunBridge', () => {
  it('passes a bounded draft only to a hosted creation', async () => {
    const input = { requestId: 'r1', instruction: 'create', sheetDraft: '{}' }
    const take = (raw: unknown) => createHostedRunBridge(fakeIpc(raw).ipc).takeHostedRun()
    expect(await take(input)).toEqual(input)
    expect(await take({ ...input, direct: true })).not.toHaveProperty('sheetDraft')
    expect(await take({ ...input, sheetDraft: 'x'.repeat(6001) })).not.toHaveProperty('sheetDraft')
  })

  it('passes the conversation of a direct take on, and only of a direct one', async () => {
    const take = (raw: unknown) => createHostedRunBridge(fakeIpc(raw).ipc).takeHostedRun()
    expect(
      await take({ requestId: 'r1', instruction: 'x', direct: true, thread: 'kb-ask-1' }),
    ).toEqual({ requestId: 'r1', instruction: 'x', direct: true, thread: 'kb-ask-1' })
    expect(await take({ requestId: 'r2', instruction: 'x', thread: 'kb-ask-1' })).toEqual({
      requestId: 'r2',
      instruction: 'x',
    })
  })

  it('buffers ai:set-hosted from preload time and replays it to a late subscriber', () => {
    const { ipc, emit } = fakeIpc()
    const bridge = createHostedRunBridge(ipc)
    const early: boolean[] = []
    bridge.onSetHosted((h) => early.push(h))
    expect(early).toEqual([]) // nothing sent yet: no replay
    emit(C.setHosted, true) // before React mounts
    const late: boolean[] = []
    const off = bridge.onSetHosted((h) => late.push(h))
    expect(late).toEqual([true])
    emit(C.setHosted, 'yes') // anything but true is false
    off()
    emit(C.setHosted, true)
    expect(late).toEqual([true, false])
    expect(early).toEqual([true, false, true])
  })

  it('validates a take, forwards cancels by id and reports a clean outcome', async () => {
    const { ipc, emit, sent } = fakeIpc({ requestId: 'r1', instruction: 'x', extra: 1 })
    const bridge = createHostedRunBridge(ipc)
    expect(await bridge.takeHostedRun()).toEqual({ requestId: 'r1', instruction: 'x' })
    expect(await createHostedRunBridge(fakeIpc({ requestId: 3 }).ipc).takeHostedRun()).toBeNull()
    const cancels: string[] = []
    const off = bridge.onHostedRunCancel((id) => cancels.push(id))
    emit(C.cancel, 'r1')
    emit(C.cancel, 42)
    off()
    emit(C.cancel, 'r2')
    expect(cancels).toEqual(['r1'])
    bridge.reportHostedRun({ requestId: 'r1', ok: true, changes: 2, summary: 's' })
    expect(sent).toEqual([[C.result, { requestId: 'r1', ok: true, changes: 2, summary: 's' }]])
  })
})
