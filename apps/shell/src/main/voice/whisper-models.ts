/**
 * The local speech models voice dictation can download.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/models/modelRegistryData.json (`whisperModels`) and getWhisperModelConfig in
 * src/helpers/whisper.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: kept the registry shape (id -> name, size, file name, download URL) and added a
 * mandatory `sha256` per entry, taken from each file's Git LFS object id on Hugging Face.
 * Upstream's shipped whisper entries carry no hash, so its verify step is a no-op for them.
 * `expectedSizeBytes` is the exact file size. The default selection moves from Base to
 * Turbo (Q5): Base is weak on Korean, and Turbo (Q5) is the smallest multilingual model
 * that handles Korean and English dictation well. The model the picker recommends is
 * chosen per computer and language in model-recommendation.ts; `recommended` here only
 * marks the default. Descriptions are i18n keys
 * (packages/ui/src/voice/i18n); the cloud, Parakeet and enterprise sections are dropped.
 * Each model also carries a plain tier (Fast, Balanced, Best) the picker shows first, with
 * the technical name second.
 *
 * The catalog lists every model in two groups: primary (Large v3 and Large v3 Turbo in their
 * quantized and full builds) and lightweight (Medium and smaller). Sizes and hashes are the
 * Git LFS metadata of ggerganov/whisper.cpp on Hugging Face; `npm run sync:whisper-models`
 * (tools/sync-whisper-models.mjs) checks them against the live repository and rewrites them
 * with --write.
 */

export type WhisperModelGroup = 'primary' | 'lightweight'

export type WhisperQuantization = 'Q5_0' | 'Q5_1' | 'Q8_0' | 'FP16'

export interface WhisperModelInfo {
  readonly name: string
  /** key into the voice strings (packages/ui/src/voice/i18n) */
  readonly descriptionKey: string
  /** key into the voice strings: tierFast, tierBalanced or tierBest */
  readonly tierKey: 'tierFast' | 'tierBalanced' | 'tierBest'
  /** primary: Large v3 and Turbo builds; lightweight: Medium and smaller */
  readonly group: WhisperModelGroup
  readonly sizeMb: number
  readonly expectedSizeBytes: number
  readonly fileName: string
  readonly downloadUrl: string
  /** the model's page on Hugging Face */
  readonly hfPageUrl: string
  /** hex SHA-256 of the file; a download that does not match is discarded */
  readonly sha256: string
  readonly quantization: WhisperQuantization
  /** parameter count, as Whisper's model card states it (e.g. '809M') */
  readonly params: string
  /** memory the model needs to run, in GB */
  readonly minRamGb: number
  readonly summaryEn: string
  readonly summaryKo: string
  readonly recommended?: boolean
}

const HF = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main'
const HF_PAGE = 'https://huggingface.co/ggerganov/whisper.cpp/blob/main'

export const WHISPER_MODELS = {
  'turbo-q5': {
    name: 'Whisper Large v3 Turbo (Q5)',
    descriptionKey: 'modelTurboQ5',
    tierKey: 'tierBalanced',
    group: 'primary',
    sizeMb: 574,
    expectedSizeBytes: 574041195,
    fileName: 'ggml-large-v3-turbo-q5_0.bin',
    downloadUrl: `${HF}/ggml-large-v3-turbo-q5_0.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-large-v3-turbo-q5_0.bin`,
    sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2',
    quantization: 'Q5_0',
    params: '809M',
    minRamGb: 2,
    summaryEn: 'Fast and accurate in many languages; the best fit for most computers.',
    summaryKo: '대부분의 컴퓨터에 알맞은 빠르고 정확한 다국어 모델입니다.',
    recommended: true,
  },
  'turbo-q8': {
    name: 'Whisper Large v3 Turbo (Q8)',
    descriptionKey: 'modelTurbo',
    tierKey: 'tierBest',
    group: 'primary',
    sizeMb: 874,
    expectedSizeBytes: 874188075,
    fileName: 'ggml-large-v3-turbo-q8_0.bin',
    downloadUrl: `${HF}/ggml-large-v3-turbo-q8_0.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-large-v3-turbo-q8_0.bin`,
    sha256: '317eb69c11673c9de1e1f0d459b253999804ec71ac4c23c17ecf5fbe24e259a1',
    quantization: 'Q8_0',
    params: '809M',
    minRamGb: 3,
    summaryEn: 'Turbo with 8-bit weights: closer to full quality for a larger download.',
    summaryKo: '8비트 Turbo 모델로, 다운로드는 더 크지만 원본 품질에 더 가깝습니다.',
  },
  turbo: {
    name: 'Whisper Large v3 Turbo (Full)',
    descriptionKey: 'modelTurbo',
    tierKey: 'tierBest',
    group: 'primary',
    sizeMb: 1625,
    expectedSizeBytes: 1624555275,
    fileName: 'ggml-large-v3-turbo.bin',
    downloadUrl: `${HF}/ggml-large-v3-turbo.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-large-v3-turbo.bin`,
    sha256: '1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69',
    quantization: 'FP16',
    params: '809M',
    minRamGb: 4,
    summaryEn: 'Unquantized Turbo at full precision.',
    summaryKo: '양자화하지 않은 원본 정밀도의 Turbo 모델입니다.',
  },
  'large-q5': {
    name: 'Whisper Large v3 (Q5)',
    descriptionKey: 'modelLargeQ5',
    tierKey: 'tierBest',
    group: 'primary',
    sizeMb: 1081,
    expectedSizeBytes: 1081140203,
    fileName: 'ggml-large-v3-q5_0.bin',
    downloadUrl: `${HF}/ggml-large-v3-q5_0.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-large-v3-q5_0.bin`,
    sha256: 'd75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1',
    quantization: 'Q5_0',
    params: '1.55B',
    minRamGb: 4,
    summaryEn: 'Large v3 at a third of the download; strongest accuracy across languages.',
    summaryKo: '다운로드 크기를 3분의 1로 줄인 Large v3로, 여러 언어에서 가장 정확합니다.',
  },
  'large-v3': {
    name: 'Whisper Large v3 (Full)',
    descriptionKey: 'modelSmall',
    tierKey: 'tierBest',
    group: 'primary',
    sizeMb: 3095,
    expectedSizeBytes: 3095033483,
    fileName: 'ggml-large-v3.bin',
    downloadUrl: `${HF}/ggml-large-v3.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-large-v3.bin`,
    sha256: '64d182b440b98d5203c4f9bd541544d84c605196c4f7b845dfa11fb23594d1e2',
    quantization: 'FP16',
    params: '1.55B',
    minRamGb: 6,
    summaryEn: 'Unquantized Large v3: highest quality, slowest and largest.',
    summaryKo: '양자화하지 않은 Large v3로, 품질은 가장 높지만 가장 느리고 큽니다.',
  },
  'medium-q5': {
    name: 'Whisper Medium (Q5)',
    descriptionKey: 'modelBase',
    tierKey: 'tierBalanced',
    group: 'lightweight',
    sizeMb: 539,
    expectedSizeBytes: 539212467,
    fileName: 'ggml-medium-q5_0.bin',
    downloadUrl: `${HF}/ggml-medium-q5_0.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-medium-q5_0.bin`,
    sha256: '19fea4b380c3a618ec4723c3eef2eb785ffba0d0538cf43f8f235e7b3b34220f',
    quantization: 'Q5_0',
    params: '769M',
    minRamGb: 2,
    summaryEn: 'Medium with 5-bit weights: good multilingual quality on modest hardware.',
    summaryKo: '5비트 Medium 모델로, 평범한 사양에서도 다국어 품질이 좋습니다.',
  },
  small: {
    name: 'Whisper Small',
    descriptionKey: 'modelSmall',
    tierKey: 'tierBalanced',
    group: 'lightweight',
    sizeMb: 488,
    expectedSizeBytes: 487601967,
    fileName: 'ggml-small.bin',
    downloadUrl: `${HF}/ggml-small.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-small.bin`,
    sha256: '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b',
    quantization: 'FP16',
    params: '244M',
    minRamGb: 2,
    summaryEn: 'Better quality than Base; a good choice for CPU-only computers.',
    summaryKo: 'Base보다 품질이 좋아 CPU만 쓰는 컴퓨터에 알맞습니다.',
  },
  'small-q5': {
    name: 'Whisper Small (Q5)',
    descriptionKey: 'modelBase',
    tierKey: 'tierFast',
    group: 'lightweight',
    sizeMb: 190,
    expectedSizeBytes: 190085487,
    fileName: 'ggml-small-q5_1.bin',
    downloadUrl: `${HF}/ggml-small-q5_1.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-small-q5_1.bin`,
    sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
    quantization: 'Q5_1',
    params: '244M',
    minRamGb: 1,
    summaryEn: 'Small at under half the download.',
    summaryKo: '다운로드 크기를 절반 이하로 줄인 Small 모델입니다.',
  },
  base: {
    name: 'Whisper Base',
    descriptionKey: 'modelBase',
    tierKey: 'tierFast',
    group: 'lightweight',
    sizeMb: 148,
    expectedSizeBytes: 147951465,
    fileName: 'ggml-base.bin',
    downloadUrl: `${HF}/ggml-base.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-base.bin`,
    sha256: '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe',
    quantization: 'FP16',
    params: '74M',
    minRamGb: 1,
    summaryEn: 'Quick and light; best for English.',
    summaryKo: '빠르고 가벼우며 영어에 가장 알맞습니다.',
  },
  tiny: {
    name: 'Whisper Tiny',
    descriptionKey: 'modelTiny',
    tierKey: 'tierFast',
    group: 'lightweight',
    sizeMb: 78,
    expectedSizeBytes: 77691713,
    fileName: 'ggml-tiny.bin',
    downloadUrl: `${HF}/ggml-tiny.bin`,
    hfPageUrl: `${HF_PAGE}/ggml-tiny.bin`,
    sha256: 'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21',
    quantization: 'FP16',
    params: '39M',
    minRamGb: 1,
    summaryEn: 'Fastest and smallest, with lower accuracy.',
    summaryKo: '가장 빠르고 작지만 정확도는 낮습니다.',
  },
} as const satisfies Record<string, WhisperModelInfo>

export type WhisperModelId = keyof typeof WHISPER_MODELS

export const DEFAULT_WHISPER_MODEL: WhisperModelId = 'turbo-q5'

export function isWhisperModelId(value: unknown): value is WhisperModelId {
  return typeof value === 'string' && Object.hasOwn(WHISPER_MODELS, value)
}

export function getWhisperModelInfo(id: WhisperModelId): WhisperModelInfo {
  return WHISPER_MODELS[id]
}

export function getValidModelNames(): WhisperModelId[] {
  return Object.keys(WHISPER_MODELS) as WhisperModelId[]
}
