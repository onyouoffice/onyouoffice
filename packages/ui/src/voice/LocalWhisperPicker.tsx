/**
 * The local speech model list: pick, download (with progress and cancel), delete, and a
 * detail view per model.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/components/LocalWhisperPicker.tsx, src/components/ui/ModelCardList.tsx (ModelCard)
 * and src/components/ui/DownloadProgressBar.tsx at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: one file over the voice bridge instead of electronAPI and useModelDownload;
 * the model list and download progress come from VoiceStatus and the progress event. The
 * ConfirmDialog became an inline confirm row. Dropped legacy and policy-blocked models,
 * color schemes, speed/ETA and the registry-version reload. Tailwind/shadcn styling became
 * the .voice-model* rules on theme tokens; strings come from VOICE_STRINGS. Each row leads
 * with the model name and a non-shrinking size badge; the recommended model carries a
 * badge and the reason it was picked. Primary models come first and the lightweight ones
 * sit in a fold. Clicking a row opens a detail dialog (architecture, parameters,
 * quantization, size, memory, file, checksum, Hugging Face link) in place of spec links.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Lang } from '@genoffice/i18n'
import { voiceT, type VoiceStringKey } from './strings-voice'
import {
  whisperModelGroup,
  type VoiceDownloadProgress,
  type VoiceModelView,
  type VoiceStatus,
} from './voice-bridge'

/** where a model without its own page links: the whisper.cpp model repository */
export const WHISPER_HF_DEFAULT_URL = 'https://huggingface.co/ggerganov/whisper.cpp/tree/main'

const WHISPER_ARCHITECTURE = 'OpenAI Whisper · whisper.cpp GGML'

function formatBytes(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)}KB`
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(1)}MB`
  return `${(bytes / 1_000_000_000).toFixed(2)}GB`
}

/**
 * A model's download size in decimal units: under 1000 MB as whole megabytes ("574 MB"),
 * from there as gigabytes with two decimals ("1.08 GB"). The exact byte count wins over
 * the rounded megabytes when main sends it.
 */
export function formatWhisperSize(sizeMb: number, expectedSizeBytes?: number): string {
  const mb = expectedSizeBytes && expectedSizeBytes > 0 ? expectedSizeBytes / 1_000_000 : sizeMb
  if (mb < 1000) return `${Math.max(1, Math.round(mb))} MB`
  return `${(mb / 1000).toFixed(2)} GB`
}

export function sizeLabel(lang: Lang, sizeMb: number): string {
  return sizeMb >= 1000
    ? `${(sizeMb / 1000).toFixed(1)} GB`
    : voiceT(lang, 'sizeMb', { size: sizeMb })
}

function modelSize(model: VoiceModelView): string {
  return formatWhisperSize(model.sizeMb, model.expectedSizeBytes)
}

/** the one-line description: main's own summary for en/ko, else the translated key */
export function modelSummary(lang: Lang, model: VoiceModelView): string {
  if (lang === 'ko' && model.summaryKo) return model.summaryKo
  if (lang === 'en' && model.summaryEn) return model.summaryEn
  return voiceT(lang, model.descriptionKey as VoiceStringKey)
}

/** the quantization explained in plain words, or null when it is not known */
export function quantizationLabel(lang: Lang, model: VoiceModelView): string | null {
  const q = (model.quantization ?? '').toLowerCase()
  const file = (model.fileName ?? '').toLowerCase()
  if (/q5/.test(q) || /q5_/.test(file)) return voiceT(lang, 'quantQ5')
  if (/q8/.test(q) || /q8_/.test(file)) return voiceT(lang, 'quantQ8')
  if (/fp16|f16/.test(q) || (!q && file.endsWith('.bin'))) return voiceT(lang, 'quantFp16')
  return model.quantization || null
}

export function DownloadProgressBar({
  lang,
  modelName,
  progress,
}: {
  readonly lang: Lang
  readonly modelName: string
  readonly progress: VoiceDownloadProgress
}) {
  const pct = Math.round(progress.percentage)
  const indeterminate = progress.totalBytes === 0 && progress.downloadedBytes > 0
  return (
    <div className="voice-progress">
      <div className="voice-progress-head">
        <span className="voice-progress-pct">{indeterminate ? '···' : `${pct}%`}</span>
        <span className="voice-progress-label">
          {voiceT(lang, 'downloading', { model: modelName })}
        </span>
        {indeterminate && (
          <span className="voice-progress-bytes">{formatBytes(progress.downloadedBytes)}</span>
        )}
      </div>
      <div
        className="voice-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : pct}
      >
        <div
          className={indeterminate ? 'voice-progress-fill indeterminate' : 'voice-progress-fill'}
          style={indeterminate ? undefined : { width: `${Math.min(pct, 100)}%` }}
        />
      </div>
    </div>
  )
}

/** the model's main action for its state: Download, Cancel, Use, or nothing while in use */
function ModelAction({
  lang,
  model,
  isSelected,
  isCancelling,
  prominent,
  onSelect,
  onDownload,
  onCancelDownload,
}: {
  readonly lang: Lang
  readonly model: VoiceModelView
  readonly isSelected: boolean
  readonly isCancelling: boolean
  /** the dialog's large button, which also names the size */
  readonly prominent?: boolean
  readonly onSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onCancelDownload: () => void
}) {
  if (isSelected) return null
  if (model.downloaded)
    return (
      <button
        type="button"
        className={prominent ? 'voice-primary-btn' : 'voice-text-btn primary'}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(model.id)
        }}
      >
        {voiceT(lang, 'useModel')}
      </button>
    )
  if (model.isDownloading)
    return (
      <button
        type="button"
        className="voice-text-btn danger"
        disabled={isCancelling}
        onClick={(e) => {
          e.stopPropagation()
          onCancelDownload()
        }}
      >
        {isCancelling ? '…' : voiceT(lang, 'cancel')}
      </button>
    )
  return (
    <button
      type="button"
      className={prominent ? 'voice-primary-btn' : 'voice-text-btn primary'}
      onClick={(e) => {
        e.stopPropagation()
        onDownload(model.id)
      }}
    >
      {prominent
        ? voiceT(lang, 'downloadSize', { size: modelSize(model) })
        : voiceT(lang, 'download')}
    </button>
  )
}

interface ModelCardProps {
  readonly lang: Lang
  readonly model: VoiceModelView
  readonly isSelected: boolean
  readonly isCancelling: boolean
  /** the reason line under the recommended model */
  readonly reason: string | undefined
  readonly progress?: VoiceDownloadProgress | null
  readonly onSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onDelete: (id: string) => void
  readonly onCancelDownload: () => void
  /** opens the detail dialog; without it the row is not clickable */
  readonly onOpenDetails?: (id: string) => void
}

/** One model row: name, size, badges, description, and its actions. */
export function ModelCard({
  lang,
  model,
  isSelected,
  isCancelling,
  reason,
  progress,
  onSelect,
  onDownload,
  onDelete,
  onCancelDownload,
  onOpenDetails,
}: ModelCardProps) {
  const dot = isSelected
    ? 'selected'
    : model.downloaded
      ? 'downloaded'
      : model.isDownloading
        ? 'downloading'
        : 'idle'
  const open = onOpenDetails ? () => onOpenDetails(model.id) : undefined
  const classes = ['voice-model']
  if (isSelected) classes.push('selected')
  if (model.recommended) classes.push('recommended')
  if (open) classes.push('clickable')
  return (
    <div
      className={classes.join(' ')}
      data-model={model.id}
      onClick={open}
      role={open ? 'button' : undefined}
      tabIndex={open ? 0 : undefined}
      aria-haspopup={open ? 'dialog' : undefined}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        // Enter or Space on an inner button belongs to that button
        if (!open || e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
    >
      <span className={`voice-model-dot ${dot}`} aria-hidden />
      <span className="voice-model-text">
        <span className="voice-model-name" dir="ltr">
          {model.name}
        </span>
        <span className="voice-model-meta">
          <span className="voice-size-badge" dir="ltr">
            {modelSize(model)}
          </span>
          {model.recommended && <span className="voice-badge">{voiceT(lang, 'recommended')}</span>}
          {isSelected && <span className="voice-badge success">{voiceT(lang, 'active')}</span>}
        </span>
        <span className="voice-model-desc">{modelSummary(lang, model)}</span>
        {reason && <span className="voice-recommended-reason">{reason}</span>}
        {progress && model.isDownloading && (
          <DownloadProgressBar lang={lang} modelName={model.name} progress={progress} />
        )}
      </span>
      <span className="voice-model-actions">
        <ModelAction
          lang={lang}
          model={model}
          isSelected={isSelected}
          isCancelling={isCancelling}
          onSelect={onSelect}
          onDownload={onDownload}
          onCancelDownload={onCancelDownload}
        />
        {model.downloaded && (
          <button
            type="button"
            className="voice-icon-btn danger"
            title={voiceT(lang, 'delete')}
            aria-label={voiceT(lang, 'delete')}
            onClick={(e) => {
              e.stopPropagation()
              onDelete(model.id)
            }}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              aria-hidden
            >
              <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {open && (
          <span className="voice-model-chevron" title={voiceT(lang, 'modelDetails')} aria-hidden>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
              <path
                d="M3.5 2l3 3-3 3"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
      </span>
    </div>
  )
}

/** a language code as a name in the UI language, e.g. 'ko' in Korean is 한국어 */
export function languageName(lang: Lang, code: string): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/** the reason line under the recommended model, or '' when main gave none */
export function recommendationReason(
  lang: Lang,
  recommendation: VoiceStatus['recommendation'],
): string {
  if (!recommendation) return ''
  return voiceT(lang, recommendation.device === 'mac' ? 'recommendedMac' : 'recommendedPc', {
    language: languageName(lang, recommendation.language),
  })
}

interface ModelDetailModalProps {
  readonly lang: Lang
  readonly model: VoiceModelView
  readonly isSelected: boolean
  readonly isCancelling: boolean
  readonly progress?: VoiceDownloadProgress | null
  readonly onClose: () => void
  readonly onSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onCancelDownload: () => void
}

/**
 * What a model is, in one dialog. Rendered inside the settings popover (not portaled), so
 * a press on it never counts as outside the popover; Escape closes only the dialog.
 */
export function ModelDetailModal({
  lang,
  model,
  isSelected,
  isCancelling,
  progress,
  onClose,
  onSelect,
  onDownload,
  onCancelDownload,
}: ModelDetailModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const titleId = `voice-model-detail-${model.id}`

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    // capture phase: the popover closes on a bubbling Escape, which must not see this one
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      previous?.focus?.()
    }
  }, [])

  const quantization = quantizationLabel(lang, model)
  const rows: { key: VoiceStringKey; value: ReactNode }[] = [
    { key: 'detailArchitecture', value: <span dir="ltr">{WHISPER_ARCHITECTURE}</span> },
  ]
  if (model.params) rows.push({ key: 'detailParams', value: <span dir="ltr">{model.params}</span> })
  if (quantization) rows.push({ key: 'detailQuantization', value: quantization })
  rows.push({ key: 'detailSize', value: <span dir="ltr">{modelSize(model)}</span> })
  if (model.minRamGb)
    rows.push({ key: 'detailRam', value: voiceT(lang, 'detailRamValue', { gb: model.minRamGb }) })
  rows.push({
    key: 'detailLanguages',
    value: voiceT(
      lang,
      whisperModelGroup(model) === 'lightweight' ? 'accuracyLight' : 'accuracyPrimary',
    ),
  })
  if (model.fileName)
    rows.push({
      key: 'detailFile',
      value: (
        <span className="voice-detail-file">
          <code dir="ltr">{model.fileName}</code>
          {model.sha256 && (
            <span className="voice-badge success" title={model.sha256}>
              {voiceT(lang, 'shaVerified')}
            </span>
          )}
        </span>
      ),
    })

  return (
    <div
      className="voice-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="voice-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="voice-modal-head">
          <span className="voice-modal-title-wrap">
            <span className="voice-modal-title" id={titleId} dir="ltr">
              {model.name}
            </span>
            {model.recommended && (
              <span className="voice-badge">{voiceT(lang, 'recommended')}</span>
            )}
            {isSelected && <span className="voice-badge success">{voiceT(lang, 'active')}</span>}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="voice-icon-btn"
            title={voiceT(lang, 'close')}
            aria-label={voiceT(lang, 'close')}
            onClick={onClose}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path
                d="M2 2l6 6M8 2 2 8"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <p className="voice-modal-summary">{modelSummary(lang, model)}</p>
        <dl className="voice-modal-specs">
          {rows.map((row) => (
            <div className="voice-modal-spec" key={row.key}>
              <dt>{voiceT(lang, row.key)}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
        {progress && model.isDownloading && (
          <DownloadProgressBar lang={lang} modelName={model.name} progress={progress} />
        )}
        <div className="voice-modal-foot">
          <a
            className="voice-hf-link"
            href={model.hfPageUrl ?? WHISPER_HF_DEFAULT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {voiceT(lang, 'viewOnHf')}
          </a>
          <ModelAction
            lang={lang}
            model={model}
            isSelected={isSelected}
            isCancelling={isCancelling}
            prominent
            onSelect={onSelect}
            onDownload={onDownload}
            onCancelDownload={onCancelDownload}
          />
        </div>
      </div>
    </div>
  )
}

interface LocalWhisperPickerProps {
  readonly lang: Lang
  readonly models: readonly VoiceModelView[]
  readonly selectedModel: string
  readonly progress: VoiceDownloadProgress | null
  readonly recommendation?: VoiceStatus['recommendation']
  readonly onModelSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onDelete: (id: string) => void
  readonly onCancelDownload: () => void
}

/** primary models first; within a section the recommended one leads, else main's order */
function sortForPicker(models: readonly VoiceModelView[]): VoiceModelView[] {
  return [...models].sort((a, b) => Number(b.recommended) - Number(a.recommended))
}

export function LocalWhisperPicker({
  lang,
  models,
  selectedModel,
  progress,
  recommendation,
  onModelSelect,
  onDownload,
  onDelete,
  onCancelDownload,
}: LocalWhisperPickerProps) {
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const downloading = models.find((m) => m.isDownloading) ?? null
  const live: VoiceDownloadProgress | null =
    downloading && progress && progress.model === downloading.id && !progress.done
      ? progress
      : downloading
        ? {
            model: downloading.id,
            percentage: downloading.downloadProgress,
            downloadedBytes: downloading.downloadedBytes,
            totalBytes: downloading.totalBytes,
            done: false,
          }
        : null
  const isSelected = (m: VoiceModelView) => m.id === selectedModel && m.downloaded
  const primary = sortForPicker(models.filter((m) => whisperModelGroup(m) === 'primary'))
  const lightweight = sortForPicker(models.filter((m) => whisperModelGroup(m) === 'lightweight'))
  // the fold opens by itself while it holds a model that matters to the user
  const foldActive = lightweight.some(
    (m) => isSelected(m) || m.downloaded || m.isDownloading || m.recommended,
  )
  const [foldOpen, setFoldOpen] = useState(foldActive)
  useEffect(() => {
    if (foldActive) setFoldOpen(true)
  }, [foldActive])
  const reason = recommendationReason(lang, recommendation)
  const detail = detailId ? (models.find((m) => m.id === detailId) ?? null) : null

  const startDownload = (id: string) => {
    setCancelling(false)
    onDownload(id)
  }
  const cancelDownload = () => {
    setCancelling(true)
    onCancelDownload()
  }
  const row = (model: VoiceModelView) => (
    <ModelCard
      key={model.id}
      lang={lang}
      model={model}
      isSelected={isSelected(model)}
      isCancelling={cancelling && model.isDownloading}
      reason={model.recommended ? reason : undefined}
      progress={live && live.model === model.id ? live : null}
      onSelect={onModelSelect}
      onDownload={startDownload}
      onDelete={(id) => setConfirmDelete(id)}
      onCancelDownload={cancelDownload}
      onOpenDetails={setDetailId}
    />
  )

  return (
    <div className="voice-picker">
      {primary.length > 0 && <div className="voice-model-list">{primary.map(row)}</div>}
      {lightweight.length > 0 && (
        <details
          className="voice-more-models"
          open={foldOpen}
          onToggle={(e) => setFoldOpen(e.currentTarget.open)}
        >
          <summary className="voice-picker-heading">
            {voiceT(lang, 'moreModels', { count: lightweight.length })}
          </summary>
          <div className="voice-model-list">{lightweight.map(row)}</div>
        </details>
      )}
      {confirmDelete && (
        <div className="voice-confirm" role="alertdialog">
          <span>{voiceT(lang, 'deleteConfirm')}</span>
          <span className="voice-confirm-actions">
            <button type="button" className="voice-text-btn" onClick={() => setConfirmDelete(null)}>
              {voiceT(lang, 'cancel')}
            </button>
            <button
              type="button"
              className="voice-text-btn danger"
              onClick={() => {
                onDelete(confirmDelete)
                setConfirmDelete(null)
              }}
            >
              {voiceT(lang, 'delete')}
            </button>
          </span>
        </div>
      )}
      {detail && (
        <ModelDetailModal
          lang={lang}
          model={detail}
          isSelected={isSelected(detail)}
          isCancelling={cancelling && detail.isDownloading}
          progress={live && live.model === detail.id ? live : null}
          onClose={() => setDetailId(null)}
          onSelect={onModelSelect}
          onDownload={startDownload}
          onCancelDownload={cancelDownload}
        />
      )}
    </div>
  )
}
