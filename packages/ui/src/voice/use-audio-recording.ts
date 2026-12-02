/**
 * Microphone capture for the composer's dictation button.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/hooks/useAudioRecording.js and the batch-recording parts of src/helpers/audioManager.js
 * (getAudioConstraints, MediaRecorder start/stop/cancel, the analyser behind
 * getRecordingAudioLevel) at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript and cut down to one batch dictation into a text field. Kept
 * the hook's state shape (isRecording / isProcessing / isPreparing), the start/stop locks,
 * toggleListening, cancelRecording and getAudioLevel. Removed streaming providers, cloud
 * and enterprise routing, accounts, the agent and translation modes, start/stop cues,
 * media pausing, paste handling, snippets, onboarding demos, mic recovery and the
 * discarded-recording spool. The recording lives only in memory: it is converted to WAV,
 * handed to the local transcriber, and dropped.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  VOICE_MAX_RECORDING_MS,
  type VoiceBridge,
  type VoiceTranscribeResult,
} from './voice-bridge'
import { recordingToWav } from './wav-encode'

/** shorter than this is a stray click, not a dictation */
const MIN_RECORDING_MS = 350

export type MicError = 'denied' | 'no-device' | 'failed'

export type DictationFailure = Exclude<VoiceTranscribeResult, { ok: true }>['code'] | 'mic'

interface ActiveRecording {
  stream: MediaStream
  recorder: MediaRecorder
  chunks: Blob[]
  startedAt: number
  levelCtx: AudioContext
  analyser: AnalyserNode
  levelData: Uint8Array<ArrayBuffer>
  /** stops the recording at VOICE_MAX_RECORDING_MS */
  limitTimer: ReturnType<typeof setTimeout> | null
  /** the limit stopped it, not the user */
  limitReached: boolean
}

// Upstream asks for the processed voice path browsers tune for speech.
function getAudioConstraints(): MediaStreamConstraints {
  return {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
    },
  }
}

function micErrorOf(error: unknown): MicError {
  const name = (error as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-device'
  return 'failed'
}

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}

export interface UseAudioRecordingOptions {
  readonly bridge: VoiceBridge | null
  /** whisper language code, or 'auto' */
  readonly language?: string
  readonly onTranscript: (text: string) => void
  readonly onFailure: (failure: DictationFailure) => void
  /** the recording hit VOICE_MAX_RECORDING_MS and stopped; its text was delivered */
  readonly onLimitReached?: () => void
}

export function useAudioRecording(options: UseAudioRecordingOptions) {
  const [isRecording, setIsRecording] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isPreparing, setIsPreparing] = useState(false)
  const [micError, setMicError] = useState<MicError | null>(null)
  const activeRef = useRef<ActiveRecording | null>(null)
  const startLockRef = useRef(false)
  const stopLockRef = useRef(false)
  const stopRequestedDuringStartRef = useRef(false)
  const optionsRef = useRef(options)
  optionsRef.current = options
  const performStopRecordingRef = useRef<() => Promise<void>>(async () => {})

  const releaseRecording = useCallback((active: ActiveRecording) => {
    if (active.limitTimer) clearTimeout(active.limitTimer)
    active.limitTimer = null
    stopTracks(active.stream)
    void active.levelCtx.close().catch(() => {})
    if (activeRef.current === active) activeRef.current = null
  }, [])

  const performStopRecording = useCallback(async () => {
    const active = activeRef.current
    if (!active) {
      if (startLockRef.current) stopRequestedDuringStartRef.current = true
      return
    }
    if (stopLockRef.current) return
    stopLockRef.current = true
    try {
      const { recorder } = active
      // An already-inactive recorder (the mic went away mid-recording) fires no
      // further stop event, so waiting for one would wedge the stop lock.
      if (recorder.state !== 'inactive') {
        const stopped = new Promise<void>((resolve) => {
          recorder.onstop = () => resolve()
        })
        recorder.stop()
        await stopped
      }
      releaseRecording(active)
      setIsRecording(false)

      const elapsed = performance.now() - active.startedAt
      const blob = new Blob(active.chunks, { type: recorder.mimeType || 'audio/webm' })
      active.chunks.length = 0
      if (elapsed < MIN_RECORDING_MS || blob.size === 0) return

      const { bridge } = optionsRef.current
      if (!bridge) return
      setIsProcessing(true)
      try {
        const wav = await recordingToWav(blob)
        const result = await bridge.transcribe(wav, {
          language: optionsRef.current.language ?? 'auto',
        })
        if (result.ok) {
          optionsRef.current.onTranscript(result.text)
          if (active.limitReached) optionsRef.current.onLimitReached?.()
        } else optionsRef.current.onFailure(result.code)
      } catch {
        optionsRef.current.onFailure('failed')
      } finally {
        setIsProcessing(false)
      }
    } finally {
      stopLockRef.current = false
    }
  }, [releaseRecording])
  performStopRecordingRef.current = performStopRecording

  const performStartRecording = useCallback(async () => {
    if (startLockRef.current || activeRef.current || stopLockRef.current) return
    const { bridge } = optionsRef.current
    if (!bridge) return
    startLockRef.current = true
    stopRequestedDuringStartRef.current = false
    setIsPreparing(true)
    setMicError(null)
    try {
      const allowed = await bridge.requestMicAccess()
      if (!allowed) {
        setMicError('denied')
        optionsRef.current.onFailure('mic')
        return
      }
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia(getAudioConstraints())
      } catch (error) {
        setMicError(micErrorOf(error))
        optionsRef.current.onFailure('mic')
        return
      }
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      // The waveform's level source: an analyser on the same stream, never recorded.
      const levelCtx = new AudioContext()
      const analyser = levelCtx.createAnalyser()
      analyser.fftSize = 1024
      levelCtx.createMediaStreamSource(stream).connect(analyser)
      const active: ActiveRecording = {
        stream,
        recorder,
        chunks,
        startedAt: performance.now(),
        levelCtx,
        analyser,
        levelData: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
        limitTimer: null,
        limitReached: false,
      }
      activeRef.current = active
      recorder.start()
      // past the limit the audio could not be sent at all: stop and keep what was said
      active.limitTimer = setTimeout(() => {
        active.limitTimer = null
        if (activeRef.current !== active) return
        active.limitReached = true
        void performStopRecordingRef.current()
      }, VOICE_MAX_RECORDING_MS)
      setIsRecording(true)
    } finally {
      startLockRef.current = false
      setIsPreparing(false)
    }
    // A release that arrived while the mic was opening (hold-to-talk tap) stops now.
    if (stopRequestedDuringStartRef.current) {
      stopRequestedDuringStartRef.current = false
      await performStopRecording()
    }
  }, [performStopRecording])

  const cancelRecording = useCallback(() => {
    const active = activeRef.current
    if (!active) return false
    active.recorder.onstop = null
    active.chunks.length = 0
    if (active.recorder.state !== 'inactive') active.recorder.stop()
    releaseRecording(active)
    setIsRecording(false)
    return true
  }, [releaseRecording])

  // Live input level (RMS 0..~1) for the waveform; 0 (waveform rests) when not live.
  const getAudioLevel = useCallback((): number => {
    const active = activeRef.current
    if (!active) return 0
    if (active.levelCtx.state === 'suspended') {
      // A suspended context reads flat silence — nudge it awake (not awaited).
      active.levelCtx.resume().catch(() => {})
      return 0
    }
    if (active.levelCtx.state !== 'running') return 0
    active.analyser.getByteTimeDomainData(active.levelData)
    let sum = 0
    for (let i = 0; i < active.levelData.length; i++) {
      const v = ((active.levelData[i] ?? 128) - 128) / 128
      sum += v * v
    }
    return Math.sqrt(sum / active.levelData.length)
  }, [])

  // Unmount (panel closed, tab switched away) drops an open recording unheard.
  useEffect(() => () => void cancelRecording(), [cancelRecording])

  const toggleListening = useCallback(async () => {
    if (activeRef.current) await performStopRecording()
    else if (!isProcessing) await performStartRecording()
  }, [isProcessing, performStartRecording, performStopRecording])

  return {
    isRecording,
    isProcessing,
    isPreparing,
    micError,
    clearMicError: () => setMicError(null),
    startRecording: performStartRecording,
    stopRecording: performStopRecording,
    cancelRecording,
    toggleListening,
    getAudioLevel,
  }
}
