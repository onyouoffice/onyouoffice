/**
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/components/ui/liveWaveformMath.ts at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: the bar colors are theme tokens (--voice-wave-quiet / -start / -end in
 * packages/ui/src/tokens.css) instead of literal rgb() values; waveBarColor mixes the two
 * end tokens per bar, which reproduces upstream's periwinkle-to-orange strip.
 */

// Bars express loudness through scaleY + layer opacity, never height or
// background-color: a per-sample layout or paint write every 150ms is the CPU
// cost this avoids. Each bar stacks a uniform quiet layer under a gradient-hued
// active layer, and a sample cross-fades between them.
export const WAVE_MAX_PX = 20
const WAVE_MIN_PX = 2
const WAVE_QUIET_NORM = 0.14
const WAVE_QUIET_OPACITY = 0.35

// Shown uniformly by every quiet bar.
export const WAVE_QUIET_COLOR = 'var(--voice-wave-quiet)'

// --voice-wave-start → --voice-wave-end across the strip, fixed per bar.
export function waveBarColor(index: number, count: number): string {
  const t = count > 1 ? index / (count - 1) : 0
  const end = Math.round(t * 100)
  return `color-mix(in srgb, var(--voice-wave-start), var(--voice-wave-end) ${end}%)`
}

// Bars are vertically centered, so scaleY's default center origin gives
// symmetric growth.
export function waveBarVisual(norm: number): {
  scaleY: number
  quietOpacity: number
  activeOpacity: number
} {
  if (norm < WAVE_QUIET_NORM) {
    return {
      scaleY: WAVE_MIN_PX / WAVE_MAX_PX,
      quietOpacity: WAVE_QUIET_OPACITY,
      activeOpacity: 0,
    }
  }
  const height = Math.max(WAVE_MIN_PX, Math.round(Math.sqrt(norm) * WAVE_MAX_PX))
  return {
    scaleY: height / WAVE_MAX_PX,
    quietOpacity: 0,
    activeOpacity: 0.55 + 0.45 * Math.min(1, norm),
  }
}

export const WAVE_REST_VISUAL = waveBarVisual(0)
