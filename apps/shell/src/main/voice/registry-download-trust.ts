/**
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/helpers/registryDownloadTrust.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: upstream re-checks a signed remote catalog against the copy the release shipped.
 * Onyou Office ships its registry in the app and fetches no catalog, so only the publisher
 * and hash rules remain: every download must come over HTTPS from a trusted Hugging Face
 * publisher and must name the SHA-256 it expects. The download path calls
 * assertTrustedDownload before fetching, and a unit test runs it over the whole registry.
 */

// Copied from upstream's TRUSTED_HF_PUBLISHERS, narrowed to the publisher the speech
// models come from: a model from another publisher needs a reviewed change here.
const TRUSTED_HF_PUBLISHERS = new Set(['ggerganov', 'ggml-org'])

export interface DownloadEntry {
  readonly downloadUrl: string
  readonly sha256?: string
}

const publisherIsTrusted = (repo: string): boolean =>
  TRUSTED_HF_PUBLISHERS.has(repo.split('/')[0] ?? '')

export function urlIsTrusted(value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  return (
    url.protocol === 'https:' &&
    url.hostname === 'huggingface.co' &&
    publisherIsTrusted(url.pathname.slice(1))
  )
}

export function isTrusted(model: DownloadEntry): boolean {
  return urlIsTrusted(model.downloadUrl) && /^[a-f0-9]{64}$/.test(model.sha256 ?? '')
}

export function assertTrustedDownload(id: string, model: DownloadEntry): void {
  if (!isTrusted(model)) throw new Error(`Model "${id}" has no trusted download`)
}
