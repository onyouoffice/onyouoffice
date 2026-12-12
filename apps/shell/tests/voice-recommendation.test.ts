import { describe, expect, it } from 'vitest'
import { recommendWhisperModel, type VoiceHardware } from '../src/main/voice/model-recommendation'
import { apiKeyHint } from '../src/main/voice/voice-settings'
import { WHISPER_MODELS, isWhisperModelId } from '../src/main/voice/whisper-models'

const GB = 1024 ** 3
// os.totalmem() reports a little under the marketed size
const mem = (gb: number) => gb * GB - 0.3 * GB
/** cores = logical cores, as os.availableParallelism() reports them */
const hw = (platform: string, arch: string, gb: number, cores: number): VoiceHardware => ({
  platform,
  arch,
  totalMemBytes: mem(gb),
  cpuCores: cores,
})

describe('recommended on-device model', () => {
  const cases: [string, VoiceHardware, string, string][] = [
    ['Apple Silicon 32 GB, Korean', hw('darwin', 'arm64', 32, 10), 'ko', 'large-q5'],
    ['Apple Silicon 32 GB, English', hw('darwin', 'arm64', 32, 10), 'en', 'turbo-q5'],
    ['Apple Silicon 24 GB, Japanese', hw('darwin', 'arm64', 24, 8), 'ja', 'large-q5'],
    ['Apple Silicon 16 GB, Korean', hw('darwin', 'arm64', 16, 8), 'ko', 'turbo-q5'],
    ['Apple Silicon 8 GB, Korean', hw('darwin', 'arm64', 8, 8), 'ko', 'turbo-q5'],
    ['Apple Silicon 8 GB, English', hw('darwin', 'arm64', 8, 8), 'en', 'turbo-q5'],
    ['Intel Mac 16 GB 4c/8t, Korean', hw('darwin', 'x64', 16, 8), 'ko', 'small'],
    ['Intel Mac 32 GB 8c/16t, Korean', hw('darwin', 'x64', 32, 16), 'ko', 'turbo-q5'],
    ['Intel Mac 8 GB 2c/4t, Korean', hw('darwin', 'x64', 8, 4), 'ko', 'small'],
    ['Intel Mac 8 GB 2c/4t, English', hw('darwin', 'x64', 8, 4), 'en', 'base'],
    ['Windows 32 GB 8c/16t, Korean', hw('win32', 'x64', 32, 16), 'ko', 'turbo-q5'],
    ['Windows 16 GB 6c/12t, Korean', hw('win32', 'x64', 16, 12), 'ko', 'turbo-q5'],
    ['Windows 16 GB 4c/8t, Korean', hw('win32', 'x64', 16, 8), 'ko', 'small'],
    ['Windows 8 GB 4c/8t, English', hw('win32', 'x64', 8, 8), 'en', 'small'],
    ['Windows 4 GB 2c/4t, English', hw('win32', 'x64', 4, 4), 'en', 'base'],
    ['Windows 4 GB 2c/4t, Korean', hw('win32', 'x64', 4, 4), 'ko', 'small'],
    ['Windows 4 GB 1c/2t, Korean', hw('win32', 'x64', 4, 2), 'ko', 'base'],
    ['Windows on Arm 16 GB 8 cores, Korean', hw('win32', 'arm64', 16, 8), 'ko', 'turbo-q5'],
    ['Linux Arm 2 GB 4 cores, Korean', hw('linux', 'arm64', 2, 4), 'ko', 'base'],
    ['Linux 16 GB 8c/16t, British English', hw('linux', 'x64', 16, 16), 'en-GB', 'turbo-q5'],
  ]
  it.each(cases)('%s', (_name, machine, language, model) => {
    const pick = recommendWhisperModel(language, machine)
    expect(pick.model).toBe(model)
    expect(isWhisperModelId(pick.model)).toBe(true)
    expect(pick.language).toBe(language)
  })

  it('recommends a model that fits in the memory of the computer it was picked for', () => {
    for (const [, machine, language] of cases) {
      const pick = recommendWhisperModel(language, machine)
      const ram = machine.totalMemBytes / GB + 0.5
      expect(WHISPER_MODELS[pick.model].minRamGb).toBeLessThanOrEqual(Math.max(1, ram))
    }
  })

  it('names the kind of computer for the reason line', () => {
    expect(recommendWhisperModel('ko', hw('darwin', 'arm64', 16, 8)).device).toBe('mac')
    expect(recommendWhisperModel('ko', hw('darwin', 'x64', 16, 8)).device).toBe('mac')
    expect(recommendWhisperModel('ko', hw('win32', 'x64', 16, 8)).device).toBe('pc')
  })
})

describe('saved key hint', () => {
  it('shows only the last four characters of a long key', () => {
    expect(apiKeyHint('sk-proj-abcdefgh1234')).toBe('1234')
    expect(apiKeyHint('short-key')).toBe('')
    expect(apiKeyHint('')).toBe('')
  })
})
