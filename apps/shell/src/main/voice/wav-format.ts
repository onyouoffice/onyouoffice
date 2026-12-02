/**
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/ffmpegUtils.js (isWavFormat, parseWavFormat, isPcm16Mono16kWav) at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript over Uint8Array. FFmpeg conversion is not carried over: the
 * renderer records straight to 16 kHz mono PCM16 WAV, and anything else is refused.
 */

export interface WavFormat {
  audioFormat: number
  channels: number
  sampleRate: number
  bitsPerSample: number
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  let out = ''
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i] ?? 0)
  return out
}

export function isWavFormat(bytes: Uint8Array): boolean {
  return bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WAVE'
}

export function parseWavFormat(bytes: Uint8Array): WavFormat | null {
  if (!isWavFormat(bytes)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 12 // Skip RIFF header (4) + size (4) + WAVE (4)
  while (offset < bytes.length - 8) {
    const chunkId = ascii(bytes, offset, offset + 4)
    const chunkSize = view.getUint32(offset + 4, true)
    if (chunkId === 'fmt ') {
      if (offset + 24 > bytes.length) return null
      return {
        audioFormat: view.getUint16(offset + 8, true),
        channels: view.getUint16(offset + 10, true),
        sampleRate: view.getUint32(offset + 12, true),
        bitsPerSample: view.getUint16(offset + 22, true),
      }
    }
    // RIFF chunks are word-aligned; chunkSize excludes the padding byte.
    offset += 8 + chunkSize + (chunkSize % 2)
  }
  return null
}

// Local engines take 16 kHz mono PCM16 WAV as-is.
export function isPcm16Mono16kWav(bytes: Uint8Array): boolean {
  const format = parseWavFormat(bytes)
  return (
    format?.audioFormat === 1 &&
    format.channels === 1 &&
    format.sampleRate === 16000 &&
    format.bitsPerSample === 16
  )
}
