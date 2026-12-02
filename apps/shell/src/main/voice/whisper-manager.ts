/**
 * Local speech models and transcription for voice dictation.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr), src/helpers/whisper.js
 * at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: ported to TypeScript with paths and the download transport injected. Kept the
 * model download/status/delete flow, the server-mode transcription and result parsing.
 * Removed the enterprise policy gate, GPU selection and wake re-warm, the LAN server, the
 * VAD model resolution, installed-model bookkeeping and the debug logger. Audio arrives as
 * bytes over IPC and goes straight to the local server: it is never written to disk.
 */
import { existsSync, promises as fsPromises } from 'node:fs'
import { join } from 'node:path'
import {
  checkDiskSpace,
  cleanupStaleDownloads,
  createDownloadInProgressError,
  createDownloadSignal,
  downloadFile,
  validateFileSize,
  type DownloadTransport,
} from './download-utils'
import { assertTrustedDownload } from './registry-download-trust'
import {
  getValidModelNames,
  getWhisperModelInfo,
  isWhisperModelId,
  type WhisperModelId,
} from './whisper-models'
import type { WhisperServerManager } from './whisper-server'

// Room a download reserves: the model file plus headroom.
const WHISPER_DISK_SPACE_FACTOR = 1.2

export interface ModelStatus {
  model: WhisperModelId
  downloaded: boolean
  isDownloading: boolean
  downloadProgress: number
  downloadedBytes: number
  totalBytes: number
  size_bytes?: number
}

export interface DownloadProgressEvent {
  type: 'progress' | 'complete'
  model: WhisperModelId
  downloaded_bytes?: number
  total_bytes?: number
  percentage: number
}

export type TranscriptionResult =
  { success: true; text: string } | { success: false; message: string; error?: string }

export interface WhisperManagerOptions {
  /** resolved on use, after the app has settled its userData path */
  readonly modelsDir: () => string
  readonly serverManager: WhisperServerManager
  readonly transport: DownloadTransport
  readonly userAgent: string
}

interface DownloadProcess {
  abort: () => void
  model: WhisperModelId
  percentage: number
  downloadedBytes: number
  totalBytes: number
}

export class WhisperManager {
  private currentDownloadProcess: DownloadProcess | null = null
  private activeTranscriptions = 0
  currentServerModel: WhisperModelId | null = null

  constructor(private readonly options: WhisperManagerOptions) {}

  get serverManager(): WhisperServerManager {
    return this.options.serverManager
  }

  getModelsDir(): string {
    return this.options.modelsDir()
  }

  validateModelName(modelName: unknown): asserts modelName is WhisperModelId {
    // Only allow known model names to prevent path traversal attacks
    if (!isWhisperModelId(modelName)) {
      throw new Error(
        `Invalid model name: ${String(modelName)}. Valid models: ${getValidModelNames().join(', ')}`,
      )
    }
  }

  getModelPath(modelName: WhisperModelId): string {
    this.validateModelName(modelName)
    return join(this.getModelsDir(), getWhisperModelInfo(modelName).fileName)
  }

  isModelDownloaded(modelName: WhisperModelId): boolean {
    return existsSync(this.getModelPath(modelName))
  }

  get isBusy(): boolean {
    return this.activeTranscriptions > 0
  }

  async downloadWhisperModel(
    modelName: WhisperModelId,
    progressCallback?: (event: DownloadProgressEvent) => void,
  ): Promise<{ model: WhisperModelId; downloaded: true; size_bytes: number }> {
    this.validateModelName(modelName)
    const info = getWhisperModelInfo(modelName)
    assertTrustedDownload(modelName, info)

    const modelPath = this.getModelPath(modelName)
    const modelsDir = this.getModelsDir()

    if (existsSync(modelPath)) {
      const stats = await fsPromises.stat(modelPath)
      return { model: modelName, downloaded: true, size_bytes: stats.size }
    }

    if (this.currentDownloadProcess) {
      throw createDownloadInProgressError(modelName, this.currentDownloadProcess.model)
    }

    const { signal, abort } = createDownloadSignal()
    const downloadProcess: DownloadProcess = {
      abort,
      model: modelName,
      percentage: 0,
      downloadedBytes: 0,
      totalBytes: 0,
    }
    this.currentDownloadProcess = downloadProcess

    try {
      await fsPromises.mkdir(modelsDir, { recursive: true })
      await cleanupStaleDownloads(modelsDir)

      const required = info.expectedSizeBytes * WHISPER_DISK_SPACE_FACTOR
      const spaceCheck = await checkDiskSpace(modelsDir, required)
      if (!spaceCheck.ok) {
        throw Object.assign(
          new Error(
            `Not enough disk space to download model. Need ~${Math.round(required / 1_000_000)}MB, ` +
              `only ${Math.round(spaceCheck.availableBytes / 1_000_000)}MB available.`,
          ),
          { code: 'ERR_DISK_SPACE' },
        )
      }

      await downloadFile(info.downloadUrl, modelPath, {
        transport: this.options.transport,
        userAgent: this.options.userAgent,
        signal,
        expectedSize: info.expectedSizeBytes,
        expectedSha256: info.sha256,
        onProgress: (downloadedBytes, totalBytes) => {
          const percentage = totalBytes > 0 ? Math.round((downloadedBytes / totalBytes) * 100) : 0
          downloadProcess.percentage = percentage
          downloadProcess.downloadedBytes = downloadedBytes
          downloadProcess.totalBytes = totalBytes
          progressCallback?.({
            type: 'progress',
            model: modelName,
            downloaded_bytes: downloadedBytes,
            total_bytes: totalBytes,
            percentage,
          })
        },
      })

      await validateFileSize(modelPath, info.expectedSizeBytes)
      const stats = await fsPromises.stat(modelPath)
      progressCallback?.({ type: 'complete', model: modelName, percentage: 100 })
      return { model: modelName, downloaded: true, size_bytes: stats.size }
    } catch (error) {
      if ((error as { isAbort?: boolean }).isAbort) {
        throw Object.assign(new Error('Download interrupted by user'), {
          code: 'DOWNLOAD_CANCELLED',
        })
      }
      throw error
    } finally {
      if (this.currentDownloadProcess === downloadProcess) this.currentDownloadProcess = null
    }
  }

  cancelDownload(): boolean {
    if (!this.currentDownloadProcess) return false
    this.currentDownloadProcess.abort()
    return true
  }

  async checkModelStatus(modelName: WhisperModelId): Promise<ModelStatus> {
    const modelPath = this.getModelPath(modelName)
    const active = this.currentDownloadProcess?.model === modelName
    const status: ModelStatus = {
      model: modelName,
      downloaded: false,
      isDownloading: active,
      downloadProgress: active ? (this.currentDownloadProcess?.percentage ?? 0) : 0,
      downloadedBytes: active ? (this.currentDownloadProcess?.downloadedBytes ?? 0) : 0,
      totalBytes: active ? (this.currentDownloadProcess?.totalBytes ?? 0) : 0,
    }
    if (existsSync(modelPath)) {
      const stats = await fsPromises.stat(modelPath)
      return { ...status, downloaded: true, size_bytes: stats.size }
    }
    return status
  }

  async listWhisperModels(): Promise<ModelStatus[]> {
    const out: ModelStatus[] = []
    for (const model of getValidModelNames()) out.push(await this.checkModelStatus(model))
    return out
  }

  async deleteWhisperModel(modelName: WhisperModelId): Promise<boolean> {
    const modelPath = this.getModelPath(modelName)
    if (!existsSync(modelPath)) return false
    if (this.currentServerModel === modelName) await this.stopServer()
    await fsPromises.unlink(modelPath)
    return true
  }

  async stopServer(): Promise<void> {
    await this.serverManager.stop()
    this.currentServerModel = null
  }

  async transcribeLocalWhisper(
    audio: Uint8Array,
    options: { model: WhisperModelId; language?: string | null; signal?: AbortSignal },
  ): Promise<TranscriptionResult> {
    if (!this.serverManager.isAvailable()) {
      throw Object.assign(new Error('whisper-server binary not found'), { code: 'NO_SERVER' })
    }
    const model = options.model
    const modelPath = this.getModelPath(model)
    if (!existsSync(modelPath)) {
      throw Object.assign(new Error(`Whisper model "${model}" not downloaded`), {
        code: 'NO_MODEL',
      })
    }
    if (!audio || audio.length === 0) throw new Error('Audio buffer is empty')

    // Mark the server busy so an idle stop does not kill an in-flight dictation.
    this.activeTranscriptions += 1
    try {
      await this.serverManager.start(modelPath, {})
      this.currentServerModel = model
      const result = await this.serverManager.transcribe(audio, {
        language: options.language ?? null,
        ...(options.signal ? { signal: options.signal } : {}),
      })
      return this.parseWhisperResult(result)
    } finally {
      this.activeTranscriptions -= 1
    }
  }

  // Normalize whitespace: replace newlines with spaces and collapse multiple spaces
  // whisper.cpp returns text with \n between audio segments which causes formatting issues
  normalizeWhitespace(text: string): string {
    return text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()
  }

  parseWhisperResult(result: Record<string, unknown>): TranscriptionResult {
    // Handle whisper.cpp JSON format (CLI mode)
    if (Array.isArray(result.transcription)) {
      const text = this.normalizeWhitespace(
        (result.transcription as { text?: unknown }[])
          .map((seg) => (typeof seg.text === 'string' ? seg.text : ''))
          .join(''),
      )
      if (!text || this.isBlankAudioMarker(text)) {
        return { success: false, message: 'No audio detected' }
      }
      return { success: true, text }
    }

    // Handle whisper-server format (has "text" field directly)
    if (result.text !== undefined) {
      const text = typeof result.text === 'string' ? this.normalizeWhitespace(result.text) : ''
      if (!text || this.isBlankAudioMarker(text)) {
        return { success: false, message: 'No audio detected' }
      }
      return { success: true, text }
    }

    // A response with neither shape is a broken backend, not silence.
    const serverError = typeof result.error === 'string' && result.error.trim()
    return {
      success: false,
      error: 'invalid_response',
      message: serverError
        ? `Transcription engine error: ${serverError}`
        : 'Transcription engine returned an unexpected response',
    }
  }

  // whisper.cpp outputs "[BLANK_AUDIO]" when there's silence or insufficient audio
  isBlankAudioMarker(text: string): boolean {
    const normalized = text.trim().toLowerCase()
    return normalized === '[blank_audio]' || normalized === '[ blank_audio ]'
  }
}
