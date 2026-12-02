/**
 * The local speech model list: pick, download (with progress and cancel) and delete.
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/components/LocalWhisperPicker.tsx, src/components/ui/ModelCardList.tsx (ModelCard)
 * and src/components/ui/DownloadProgressBar.tsx at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: one file over the voice bridge instead of electronAPI and useModelDownload;
 * the model list and download progress come from VoiceStatus and the progress event. The
 * ConfirmDialog became an inline confirm row. Dropped spec links, legacy and policy-blocked
 * models, color schemes, speed/ETA and the registry-version reload. Tailwind/shadcn
 * styling became the .voice-model* rules on theme tokens; strings come from VOICE_STRINGS.
 * Each card leads with a plain tier (Fast, Balanced, Best) and keeps the model name second.
 * The model main recommends for this computer and language gets its own card with one
 * download button and the reason it was picked; the rest sit under a closed "Other models".
 */
import { useState, type ReactNode } from 'react'
import type { Lang } from '@genoffice/i18n'
import { voiceT, type VoiceStringKey } from './strings-voice'
import type { VoiceDownloadProgress, VoiceModelView, VoiceStatus } from './voice-bridge'

function formatBytes(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)}KB`
  if (bytes < 1_000_000_000) return `${(bytes / 1_000_000).toFixed(1)}MB`
  return `${(bytes / 1_000_000_000).toFixed(2)}GB`
}

export function sizeLabel(lang: Lang, sizeMb: number): string {
  return sizeMb >= 1000
    ? `${(sizeMb / 1000).toFixed(1)} GB`
    : voiceT(lang, 'sizeMb', { size: sizeMb })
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

interface ModelCardProps {
  readonly lang: Lang
  readonly model: VoiceModelView
  readonly isSelected: boolean
  readonly isCancelling: boolean
  readonly onSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onDelete: (id: string) => void
  readonly onCancelDownload: () => void
}

export function ModelCard({
  lang,
  model,
  isSelected,
  isCancelling,
  onSelect,
  onDownload,
  onDelete,
  onCancelDownload,
}: ModelCardProps) {
  const isSelectable = model.downloaded && !isSelected
  const dot = isSelected
    ? 'selected'
    : model.downloaded
      ? 'downloaded'
      : model.isDownloading
        ? 'downloading'
        : 'idle'
  return (
    <div
      className={`voice-model${isSelected ? ' selected' : ''}${isSelectable ? ' selectable' : ''}`}
      onClick={() => {
        if (isSelectable) onSelect(model.id)
      }}
      role={isSelectable ? 'button' : undefined}
      tabIndex={isSelectable ? 0 : undefined}
      onKeyDown={(e) => {
        if (isSelectable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onSelect(model.id)
        }
      }}
    >
      <span className={`voice-model-dot ${dot}`} aria-hidden />
      <span className="voice-model-text">
        <span className="voice-model-name">
          {voiceT(lang, model.tierKey as VoiceStringKey)}
          <span className="voice-model-tech" dir="ltr">
            {model.name}
          </span>
        </span>
        <span className="voice-model-desc">
          {voiceT(lang, model.descriptionKey as VoiceStringKey)} · {sizeLabel(lang, model.sizeMb)}
        </span>
      </span>
      {model.recommended && <span className="voice-badge">{voiceT(lang, 'recommended')}</span>}
      <span className="voice-model-actions">
        {isSelected && <span className="voice-badge">{voiceT(lang, 'active')}</span>}
        {model.downloaded ? (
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
        ) : model.isDownloading ? (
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
        ) : (
          <button
            type="button"
            className="voice-text-btn primary"
            onClick={(e) => {
              e.stopPropagation()
              onDownload(model.id)
            }}
          >
            {voiceT(lang, 'download')}
          </button>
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

/** the reason line under the recommended card, or '' when main gave none */
export function recommendationReason(
  lang: Lang,
  recommendation: VoiceStatus['recommendation'],
): string {
  if (!recommendation) return ''
  return voiceT(lang, recommendation.device === 'mac' ? 'recommendedMac' : 'recommendedPc', {
    language: languageName(lang, recommendation.language),
  })
}

/** The recommended model: what it is, why it was picked, and one button for its state. */
function RecommendedCard({
  lang,
  model,
  reason,
  isSelected,
  progress,
  isCancelling,
  onSelect,
  onDownload,
  onCancelDownload,
}: {
  readonly lang: Lang
  readonly model: VoiceModelView
  readonly reason: string
  readonly isSelected: boolean
  readonly progress: VoiceDownloadProgress | null
  readonly isCancelling: boolean
  readonly onSelect: (id: string) => void
  readonly onDownload: (id: string) => void
  readonly onCancelDownload: () => void
}) {
  let action: ReactNode
  if (isSelected) action = <span className="voice-badge">{voiceT(lang, 'active')}</span>
  else if (model.downloaded)
    action = (
      <button type="button" className="voice-text-btn primary" onClick={() => onSelect(model.id)}>
        {voiceT(lang, 'useModel')}
      </button>
    )
  else if (model.isDownloading)
    action = (
      <button
        type="button"
        className="voice-text-btn danger"
        disabled={isCancelling}
        onClick={onCancelDownload}
      >
        {isCancelling ? '…' : voiceT(lang, 'cancel')}
      </button>
    )
  else
    action = (
      <button type="button" className="voice-primary-btn" onClick={() => onDownload(model.id)}>
        {voiceT(lang, 'downloadSize', { size: sizeLabel(lang, model.sizeMb) })}
      </button>
    )
  return (
    <div className={`voice-recommended${isSelected ? ' selected' : ''}`}>
      <span className="voice-recommended-head">
        <span className="voice-badge">{voiceT(lang, 'recommended')}</span>
        <span className="voice-model-name">
          {voiceT(lang, model.tierKey as VoiceStringKey)}
          <span className="voice-model-tech" dir="ltr">
            {model.name}
          </span>
        </span>
      </span>
      <span className="voice-model-desc">
        {voiceT(lang, model.descriptionKey as VoiceStringKey)} · {sizeLabel(lang, model.sizeMb)}
      </span>
      {reason && <span className="voice-recommended-reason">{reason}</span>}
      {progress && model.isDownloading && (
        <DownloadProgressBar lang={lang} modelName={model.name} progress={progress} />
      )}
      <span className="voice-recommended-action">{action}</span>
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
  const recommended = models.find((m) => m.recommended) ?? null
  const others = models.filter((m) => m !== recommended)
  const isSelected = (m: VoiceModelView) => m.id === selectedModel && m.downloaded
  // the summary names a model in use or downloading in the closed list, so it never hides
  const otherActive =
    others.find((m) => m.isDownloading) ?? others.find((m) => isSelected(m)) ?? null
  const startDownload = (id: string) => {
    setCancelling(false)
    onDownload(id)
  }
  const cancelDownload = () => {
    setCancelling(true)
    onCancelDownload()
  }

  return (
    <div className="voice-picker">
      {recommended && (
        <RecommendedCard
          lang={lang}
          model={recommended}
          reason={recommendationReason(lang, recommendation)}
          isSelected={isSelected(recommended)}
          progress={live && live.model === recommended.id ? live : null}
          isCancelling={cancelling && recommended.isDownloading}
          onSelect={onModelSelect}
          onDownload={startDownload}
          onCancelDownload={cancelDownload}
        />
      )}
      {others.length > 0 && (
        <details className="voice-other-models">
          <summary className="voice-picker-heading">
            {otherActive
              ? voiceT(
                  lang,
                  otherActive.isDownloading ? 'otherModelsDownloading' : 'otherModelsInUse',
                  {
                    model:
                      voiceT(lang, otherActive.tierKey as VoiceStringKey) + ' ' + otherActive.name,
                  },
                )
              : voiceT(lang, 'otherModels')}
          </summary>
          {downloading && live && downloading !== recommended && (
            <DownloadProgressBar lang={lang} modelName={downloading.name} progress={live} />
          )}
          <div className="voice-model-list">
            {others.map((model) => (
              <ModelCard
                key={model.id}
                lang={lang}
                model={model}
                isSelected={isSelected(model)}
                isCancelling={cancelling && model.isDownloading}
                onSelect={onModelSelect}
                onDownload={startDownload}
                onDelete={(id) => setConfirmDelete(id)}
                onCancelDownload={cancelDownload}
              />
            ))}
          </div>
        </details>
      )}
      {recommended?.downloaded && (
        <button
          type="button"
          className="voice-link-btn voice-delete-link"
          onClick={() => setConfirmDelete(recommended.id)}
        >
          {voiceT(lang, 'deleteModel', { model: recommended.name })}
        </button>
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
    </div>
  )
}
