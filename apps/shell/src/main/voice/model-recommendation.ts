/**
 * Which on-device speech model to recommend on this computer, for the language the user
 * dictates in. Pure: the caller passes the language and the hardware it read.
 *
 * Dictation detects the spoken language itself and the app has no separate dictation
 * language, so the UI language stands in for it. The registry has no English-only
 * (`.en`) models, so English only moves the cut-offs: smaller models already do well on
 * English, while Korean and most other languages need at least Small, and Turbo (Q5) to be
 * good.
 *
 * Apple Silicon runs whisper.cpp on the Metal GPU, so it takes the larger models; Intel
 * Macs, Windows and Linux run on the CPU, where the model size is the wait. The OS reports
 * logical cores; on x64 they are taken as two per physical core (hyper-threading), so a
 * 4-core/8-thread laptop counts as 4.
 *
 * | Computer                                    | English    | Other languages |
 * | ------------------------------------------- | ---------- | --------------- |
 * | Apple Silicon, 24 GB or more                | Turbo (Q5) | Large (Q5)      |
 * | Apple Silicon, 8 to 24 GB                   | Turbo (Q5) | Turbo (Q5)      |
 * | Apple Silicon, under 8 GB                   | Small      | Small           |
 * | CPU only, 16 GB or more and 6 cores or more | Turbo (Q5) | Turbo (Q5)      |
 * | CPU only, 8 GB or more and 4 cores or more  | Small      | Small           |
 * | CPU only, 4 GB or more and 2 cores or more  | Base       | Small           |
 * | CPU only, less                              | Base       | Base            |
 */
import type { WhisperModelId } from './whisper-models'

export interface VoiceHardware {
  /** process.platform */
  readonly platform: string
  /** process.arch of the running build */
  readonly arch: string
  readonly totalMemBytes: number
  /** logical cores (os.availableParallelism) */
  readonly cpuCores: number
}

export interface WhisperRecommendation {
  readonly model: WhisperModelId
  /** the language the pick was made for (a UI language code such as 'ko' or 'zh-TW') */
  readonly language: string
  /** words the reason line uses for this computer */
  readonly device: 'mac' | 'pc'
}

const GB = 1024 ** 3

/** true for English and its regional variants */
function isEnglish(language: string): boolean {
  return /^en(?:[-_]|$)/i.test(language)
}

export function recommendWhisperModel(language: string, hw: VoiceHardware): WhisperRecommendation {
  const english = isEnglish(language)
  // os.totalmem() reports a little under the marketed size
  const ram = hw.totalMemBytes / GB + 0.5
  // physical cores, roughly: x64 usually runs two threads per core
  const cores = hw.arch === 'arm64' ? hw.cpuCores : Math.max(1, Math.floor(hw.cpuCores / 2))
  const device = hw.platform === 'darwin' ? 'mac' : 'pc'
  let model: WhisperModelId
  if (hw.platform === 'darwin' && hw.arch === 'arm64') {
    if (ram >= 24) model = english ? 'turbo-q5' : 'large-q5'
    else if (ram >= 8) model = 'turbo-q5'
    else model = 'small'
  } else if (ram >= 16 && cores >= 6) model = 'turbo-q5'
  else if (ram >= 8 && cores >= 4) model = 'small'
  else if (ram >= 4 && cores >= 2) model = english ? 'base' : 'small'
  else model = 'base'
  return { model, language, device }
}
