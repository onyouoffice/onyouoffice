import { afterEach, describe, expect, it, vi } from 'vitest'
import { NarrationRecorder } from '../src/renderer/narration/recorder'

function microphone() {
  const stop = vi.fn()
  const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop }] }))
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  return { getUserMedia, stop }
}

afterEach(() => vi.unstubAllGlobals())

describe('microphone ownership', () => {
  it('does not request the microphone after the permission dialog outlives the caller', async () => {
    const { getUserMedia } = microphone()
    const controller = new AbortController()
    controller.abort()
    await expect(NarrationRecorder.start(controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('releases a stream granted after cancellation without starting a recorder', async () => {
    const { stop, getUserMedia } = microphone()
    const recorder = vi.fn()
    vi.stubGlobal('MediaRecorder', recorder)
    const controller = new AbortController()
    const pending = NarrationRecorder.start(controller.signal)
    expect(getUserMedia).toHaveBeenCalledOnce()
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(recorder).not.toHaveBeenCalled()
    expect(stop).toHaveBeenCalledOnce()
  })

  it('closes the microphone when the encoder cannot start', async () => {
    const { stop } = microphone()
    vi.stubGlobal(
      'MediaRecorder',
      class {
        start() {
          throw new Error('encoder unavailable')
        }
      },
    )
    await expect(NarrationRecorder.start()).rejects.toThrow('encoder unavailable')
    expect(stop).toHaveBeenCalledOnce()
  })
})
