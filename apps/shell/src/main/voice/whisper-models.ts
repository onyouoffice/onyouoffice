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
 */

export interface WhisperModelInfo {
  readonly name: string
  /** key into the voice strings (packages/ui/src/voice/i18n) */
  readonly descriptionKey: string
  /** key into the voice strings: tierFast, tierBalanced or tierBest */
  readonly tierKey: 'tierFast' | 'tierBalanced' | 'tierBest'
  readonly sizeMb: number
  readonly expectedSizeBytes: number
  readonly fileName: string
  readonly downloadUrl: string
  /** hex SHA-256 of the file; a download that does not match is discarded */
  readonly sha256: string
  readonly recommended?: boolean
}

const HF = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main'

export const WHISPER_MODELS = {
  tiny: {
    name: 'Tiny',
    descriptionKey: 'modelTiny',
    tierKey: 'tierFast',
    sizeMb: 78,
    expectedSizeBytes: 77691713,
    fileName: 'ggml-tiny.bin',
    downloadUrl: `${HF}/ggml-tiny.bin`,
    sha256: 'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21',
  },
  base: {
    name: 'Base',
    descriptionKey: 'modelBase',
    tierKey: 'tierFast',
    sizeMb: 148,
    expectedSizeBytes: 147951465,
    fileName: 'ggml-base.bin',
    downloadUrl: `${HF}/ggml-base.bin`,
    sha256: '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe',
  },
  small: {
    name: 'Small',
    descriptionKey: 'modelSmall',
    tierKey: 'tierBalanced',
    sizeMb: 488,
    expectedSizeBytes: 487601967,
    fileName: 'ggml-small.bin',
    downloadUrl: `${HF}/ggml-small.bin`,
    sha256: '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b',
  },
  'turbo-q5': {
    name: 'Turbo (Q5)',
    descriptionKey: 'modelTurboQ5',
    tierKey: 'tierBalanced',
    sizeMb: 574,
    expectedSizeBytes: 574041195,
    fileName: 'ggml-large-v3-turbo-q5_0.bin',
    downloadUrl: `${HF}/ggml-large-v3-turbo-q5_0.bin`,
    sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2',
    recommended: true,
  },
  'large-q5': {
    name: 'Large (Q5)',
    descriptionKey: 'modelLargeQ5',
    tierKey: 'tierBest',
    sizeMb: 1081,
    expectedSizeBytes: 1081140203,
    fileName: 'ggml-large-v3-q5_0.bin',
    downloadUrl: `${HF}/ggml-large-v3-q5_0.bin`,
    sha256: 'd75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1',
  },
  turbo: {
    name: 'Turbo',
    descriptionKey: 'modelTurbo',
    tierKey: 'tierBest',
    sizeMb: 1625,
    expectedSizeBytes: 1624555275,
    fileName: 'ggml-large-v3-turbo.bin',
    downloadUrl: `${HF}/ggml-large-v3-turbo.bin`,
    sha256: '1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69',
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
