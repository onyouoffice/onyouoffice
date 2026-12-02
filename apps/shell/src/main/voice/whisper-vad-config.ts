/**
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/whisperVadConfig.js and src/constants/whisperVad.json at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript with the JSON defaults inlined. Dropped the per-context
 * switch (notes and meetings do not exist here): dictation keeps VAD off, as upstream does
 * by default, because VAD on pause-heavy dictation can strip the speech.
 */

export interface WhisperVadConfig {
  threshold: number
  minSpeechDurationMs: number
  minSilenceDurationMs: number
  maxSpeechDurationS: number
  speechPadMs: number
  samplesOverlap: number
}

type VadKey = keyof WhisperVadConfig

const DEFAULTS: WhisperVadConfig = {
  threshold: 0.5,
  minSpeechDurationMs: 250,
  minSilenceDurationMs: 200,
  maxSpeechDurationS: 30,
  speechPadMs: 100,
  samplesOverlap: 0.5,
}

const LIMITS: Record<VadKey, { min: number; max: number; round: boolean }> = {
  threshold: { min: 0.1, max: 0.95, round: false },
  minSpeechDurationMs: { min: 50, max: 2000, round: true },
  minSilenceDurationMs: { min: 50, max: 2000, round: true },
  maxSpeechDurationS: { min: 5, max: 120, round: true },
  speechPadMs: { min: 0, max: 1000, round: true },
  samplesOverlap: { min: 0, max: 0.95, round: false },
}

export const DEFAULT_WHISPER_VAD_CONFIG: Readonly<WhisperVadConfig> = Object.freeze({ ...DEFAULTS })
export const VAD_LIMITS = Object.freeze(LIMITS)

export function clampVadField(key: VadKey, value: unknown): number {
  const fallback = DEFAULTS[key]
  const n = value === null || value === undefined || value === '' ? fallback : Number(value)
  if (!Number.isFinite(n)) return fallback
  const { min, max, round } = LIMITS[key]
  const clamped = Math.min(max, Math.max(min, n))
  return round ? Math.round(clamped) : clamped
}

export function sanitizeWhisperVadConfig(
  input: Partial<Record<VadKey, unknown>> | null | undefined = {},
): WhisperVadConfig {
  const merged = { ...DEFAULTS, ...(input || {}) }
  const out = {} as WhisperVadConfig
  for (const key of Object.keys(DEFAULTS) as VadKey[]) {
    out[key] = clampVadField(key, merged[key])
  }
  return out
}
