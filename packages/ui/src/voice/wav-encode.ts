/**
 * Turns a recording into the 16 kHz mono PCM16 WAV whisper-server reads, in memory.
 * (OpenWhispr converts with FFmpeg in its main process; here the renderer's own Web Audio
 * decoder does it, so no FFmpeg ships and no temporary file is written.)
 */

export const WHISPER_SAMPLE_RATE = 16000

/** PCM16 little-endian mono WAV around float samples in [-1, 1]. */
export function encodeWavPcm16(
  samples: Float32Array,
  sampleRate = WHISPER_SAMPLE_RATE,
): Uint8Array {
  const dataBytes = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(buffer)
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeAscii(36, 'data')
  view.setUint32(40, dataBytes, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0))
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Uint8Array(buffer)
}

/** Decode a MediaRecorder blob and resample it to 16 kHz mono. */
export async function recordingToWav(blob: Blob): Promise<Uint8Array> {
  const encoded = await blob.arrayBuffer()
  const decodeCtx = new AudioContext()
  let decoded: AudioBuffer
  try {
    decoded = await decodeCtx.decodeAudioData(encoded)
  } finally {
    void decodeCtx.close()
  }
  const frames = Math.max(1, Math.ceil(decoded.duration * WHISPER_SAMPLE_RATE))
  // A one-channel offline context downmixes and resamples in one render.
  const offline = new OfflineAudioContext(1, frames, WHISPER_SAMPLE_RATE)
  const source = offline.createBufferSource()
  source.buffer = decoded
  source.connect(offline.destination)
  source.start()
  const rendered = await offline.startRendering()
  return encodeWavPcm16(rendered.getChannelData(0))
}
