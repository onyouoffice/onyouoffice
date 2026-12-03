/**
 * Downloads the pinned whisper-server builds voice dictation runs on into
 * apps/shell/resources/whisper/ (git-ignored), which electron-builder ships as
 * Resources/whisper/ (extraResources: outside the asar, so no asarUnpack is needed).
 *
 *   node tools/fetch-whisper-server.mjs                 # this machine's platform-arch
 *   node tools/fetch-whisper-server.mjs --platform darwin   # darwin-arm64 + darwin-x64
 *   node tools/fetch-whisper-server.mjs --all
 *   node tools/fetch-whisper-server.mjs --optional      # warn instead of failing (dev start)
 *
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * scripts/download-whisper-cpp.js at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 * Changes: the release and each zip's sha256 are pinned in
 * apps/shell/src/main/voice/whisper-cpp-release.json and checked before extracting; the
 * GitHub API lookup, the CLI binaries and the GPU builds are dropped.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RELEASE = JSON.parse(
  readFileSync(join(ROOT, 'apps/shell/src/main/voice/whisper-cpp-release.json'), 'utf8'),
)
const BIN_DIR = join(ROOT, 'apps/shell/resources/whisper')

const args = process.argv.slice(2)
const optional = args.includes('--optional')
const platformArg = args.includes('--platform') ? args[args.indexOf('--platform') + 1] : null
const targets = args.includes('--all')
  ? Object.keys(RELEASE.assets)
  : platformArg
    ? Object.keys(RELEASE.assets).filter((key) => key.startsWith(`${platformArg}-`))
    : [`${process.platform}-${process.arch}`]

const outputName = (key, asset) => asset.output ?? asset.binary

function findFile(dir, name) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      const hit = findFile(full, name)
      if (hit) return hit
    } else if (entry.name === name) return full
  }
  return null
}

function extractZip(zipPath, destDir) {
  if (process.platform === 'linux') {
    execFileSync('unzip', ['-q', '-o', zipPath, '-d', destDir])
    return
  }
  // Git Bash can put GNU tar ahead of the Windows system tar on PATH.
  // The bundled bsdtar handles ZIP files and Windows drive-letter paths.
  const tar = process.platform === 'win32'
    ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
    : 'tar'
  execFileSync(tar, ['-xf', zipPath, '-C', destDir])
}

async function fetchOne(key) {
  const asset = RELEASE.assets[key]
  if (!asset) throw new Error(`no whisper-server build for ${key}`)
  const out = join(BIN_DIR, outputName(key, asset))
  const marker = join(BIN_DIR, `.whisper-server-${key}.json`)
  if (existsSync(out) && existsSync(marker)) {
    const seen = JSON.parse(readFileSync(marker, 'utf8'))
    if (seen.tag === RELEASE.tag && seen.sha256 === asset.sha256) {
      console.log(`[whisper-server] ${key}: present (${RELEASE.tag})`)
      return
    }
  }
  const url = `https://github.com/${RELEASE.repo}/releases/download/${RELEASE.tag}/${asset.zip}`
  console.log(`[whisper-server] ${key}: downloading ${url}`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const got = createHash('sha256').update(bytes).digest('hex')
  if (got !== asset.sha256) throw new Error(`${asset.zip}: sha256 ${got} != pinned ${asset.sha256}`)

  const work = mkdtempSync(join(tmpdir(), 'whisper-server-'))
  try {
    const zipPath = join(work, asset.zip)
    writeFileSync(zipPath, bytes)
    const extractDir = join(work, 'x')
    mkdirSync(extractDir)
    extractZip(zipPath, extractDir)
    const binary = findFile(extractDir, asset.binary)
    if (!binary) throw new Error(`${asset.zip}: ${asset.binary} not in archive`)
    mkdirSync(BIN_DIR, { recursive: true })
    copyFileSync(binary, out)
    if (process.platform !== 'win32') chmodSync(out, 0o755)
    // Windows builds link the MSVC runtime dynamically; it ships beside the exe
    for (const lib of asset.libraries ?? []) {
      const found = findFile(extractDir, lib)
      if (!found) throw new Error(`${asset.zip}: required ${lib} missing`)
      copyFileSync(found, join(BIN_DIR, lib))
    }
    writeFileSync(marker, JSON.stringify({ tag: RELEASE.tag, sha256: asset.sha256 }))
    console.log(`[whisper-server] ${key}: ${outputName(key, asset)} (${statSync(out).size} bytes)`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

try {
  for (const key of targets) await fetchOne(key)
} catch (error) {
  if (!optional) throw error
  console.warn(`[whisper-server] skipped: ${error.message} (voice dictation stays unavailable)`)
}
