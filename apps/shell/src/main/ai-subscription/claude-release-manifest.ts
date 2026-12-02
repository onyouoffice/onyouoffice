// Checksums of official Claude Code releases, read from Anthropic's release
// manifest (https://downloads.claude.ai/claude-code-releases/<version>/manifest.json).
// Used by claude-executable.ts to accept a native macOS binary whose strict
// signature check reports a modified signature only when its SHA-256 matches.
// Ported from the earlier agent panel work.
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { atomicWriteFile } from '../atomic-write'

export type ClaudeMacPlatform = 'darwin-arm64' | 'darwin-x64'

const RELEASE_BASE_URL = 'https://downloads.claude.ai/claude-code-releases'
const MANIFEST_TIMEOUT_MS = 5_000
const SHA256 = /^[a-f0-9]{64}$/

// SHA-256 values from Anthropic's 2.1.332 release manifest.
const BUNDLED_CHECKSUMS = new Set([
  '5b8214f8f082f3187420b27b4063b9b4f4d9412cd66ea436d6d1966ad582700f', // arm64
  '3ceb285194091d45b150561ac5d58ab5a58cddcdc6d086f883039a652c037cfa', // x64
])

interface ClaudeRelease {
  version: string
  platform: ClaudeMacPlatform
}

// An unavailable manifest allows offline fallback. A response that fails
// validation must never authorize a binary through the offline checksums.
async function publishedChecksum({ version, platform }: ClaudeRelease) {
  const url = `${RELEASE_BASE_URL}/${version}/manifest.json`
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      credentials: 'omit',
      signal: AbortSignal.timeout(MANIFEST_TIMEOUT_MS),
    })
    if (
      response.redirected ||
      response.url !== url ||
      (response.status >= 300 && response.status < 400)
    ) {
      void response.body?.cancel().catch(() => undefined)
      return null
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined)
      return undefined
    }
    const manifest = (await response.json()) as {
      version?: unknown
      platforms?: Partial<Record<ClaudeMacPlatform, { checksum?: unknown }>>
    } | null
    const checksum = manifest?.platforms?.[platform]?.checksum
    return manifest?.version === version && typeof checksum === 'string' && SHA256.test(checksum)
      ? checksum
      : null
  } catch (error) {
    return error instanceof SyntaxError ? null : undefined
  }
}

export async function verifyClaudeReleaseChecksum(
  checksum: string,
  release?: ClaudeRelease,
  userData?: string,
): Promise<boolean> {
  if (!SHA256.test(checksum)) return false
  if (release) {
    const cachePath = userData
      ? join(userData, 'claude-release-checksums', release.platform, release.version)
      : undefined
    const published = await publishedChecksum(release)
    if (published !== undefined) {
      if (published !== checksum) return false
      if (cachePath) {
        // Cache only a checksum that matched both the official response and the binary.
        // A separate atomic file per release and architecture avoids lost updates.
        await mkdir(dirname(cachePath), { recursive: true, mode: 0o700 })
          .then(() => atomicWriteFile(cachePath, Buffer.from(published)))
          .catch(() => undefined)
      }
      return true
    }
    if (cachePath && checksum === (await readFile(cachePath, 'utf8').catch(() => undefined))) {
      return true
    }
  }
  return BUNDLED_CHECKSUMS.has(checksum)
}
