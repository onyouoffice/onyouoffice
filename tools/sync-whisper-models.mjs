/**
 * Checks the local speech model catalog (apps/shell/src/main/voice/whisper-models.ts)
 * against the Git LFS metadata Hugging Face publishes for ggerganov/whisper.cpp.
 *
 *   node tools/sync-whisper-models.mjs           # report drift and new upstream files
 *   node tools/sync-whisper-models.mjs --check   # same; exits 1 on any drift (CI)
 *   node tools/sync-whisper-models.mjs --write   # rewrite sizes and hashes in the catalog
 *
 * Every catalog entry must download over HTTPS from a trusted publisher, name a 64-hex
 * SHA-256 and match the upstream file's LFS size and object id exactly. Upstream ggml-*.bin
 * files the catalog does not list are printed for review; they are never added on their own.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG = join(ROOT, 'apps/shell/src/main/voice/whisper-models.ts')
const REPO = 'ggerganov/whisper.cpp'
const TREE_URL = `https://huggingface.co/api/models/${REPO}/tree/main`
// same rule as apps/shell/src/main/voice/registry-download-trust.ts
const TRUSTED_HF_PUBLISHERS = new Set(['ggerganov', 'ggml-org'])
const SHA256 = /^[a-f0-9]{64}$/

const args = new Set(process.argv.slice(2))
const write = args.has('--write')

/** the catalog entries, read from the source text: { id, start, end, fields } */
function parseCatalog(source) {
  const open = source.indexOf('export const WHISPER_MODELS = {')
  const close = source.indexOf('} as const satisfies', open)
  if (open < 0 || close < 0) throw new Error('WHISPER_MODELS not found in whisper-models.ts')
  const entries = []
  const entryRe = /^ {2}('?)([\w-]+)\1: \{\n([\s\S]*?)^ {2}\},$/gm
  entryRe.lastIndex = open
  let m
  while ((m = entryRe.exec(source)) && m.index < close) {
    const body = m[3]
    const str = (key) => body.match(new RegExp(`^ {4}${key}: '([^']*)',$`, 'm'))?.[1]
    const num = (key) => {
      const v = body.match(new RegExp(`^ {4}${key}: (\\d+),$`, 'm'))?.[1]
      return v === undefined ? undefined : Number(v)
    }
    const fileName = str('fileName')
    const tpl = (key) =>
      body.match(new RegExp(`^ {4}${key}: \`\\$\\{(HF|HF_PAGE)\\}/([^\`]+)\`,$`, 'm'))?.slice(1)
    const download = tpl('downloadUrl')
    entries.push({
      id: m[2],
      bodyStart: m.index + m[0].indexOf(body),
      body,
      fileName,
      sha256: str('sha256'),
      expectedSizeBytes: num('expectedSizeBytes'),
      sizeMb: num('sizeMb'),
      downloadBase: download?.[0],
      downloadFile: download?.[1],
    })
  }
  const base = source.match(/^const HF = '([^']+)'$/m)?.[1]
  return { entries, base }
}

function publisherTrusted(url) {
  try {
    const u = new URL(url)
    return (
      u.protocol === 'https:' &&
      u.hostname === 'huggingface.co' &&
      TRUSTED_HF_PUBLISHERS.has(u.pathname.slice(1).split('/')[0] ?? '')
    )
  } catch {
    return false
  }
}

async function fetchUpstream() {
  const res = await fetch(TREE_URL, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`Hugging Face answered ${res.status} for ${TREE_URL}`)
  const tree = await res.json()
  if (!Array.isArray(tree)) throw new Error('Unexpected Hugging Face tree response')
  const files = new Map()
  for (const item of tree) {
    if (item?.type !== 'file' || !/^ggml-[\w.-]+\.bin$/.test(item.path ?? '')) continue
    const oid = item.lfs?.oid
    const size = item.lfs?.size
    if (typeof oid !== 'string' || !SHA256.test(oid) || !Number.isSafeInteger(size)) continue
    files.set(item.path, { sha256: oid, size })
  }
  if (files.size === 0) throw new Error('No GGML model files found upstream')
  return files
}

async function main() {
  let source = readFileSync(CATALOG, 'utf8')
  const { entries, base } = parseCatalog(source)
  if (entries.length === 0) throw new Error('No entries parsed from WHISPER_MODELS')
  const upstream = await fetchUpstream()

  const problems = []
  const fixes = []
  for (const e of entries) {
    const where = `${e.id} (${e.fileName ?? 'no fileName'})`
    if (!e.fileName) {
      problems.push(`${where}: missing fileName`)
      continue
    }
    const url = e.downloadBase === 'HF' && base ? `${base}/${e.downloadFile}` : undefined
    if (!url || e.downloadFile !== e.fileName) {
      problems.push(`${where}: downloadUrl must be \${HF}/${e.fileName}`)
    } else if (!publisherTrusted(url) || !url.includes(`/${REPO}/`)) {
      problems.push(`${where}: ${url} is not from the trusted publisher ${REPO}`)
    }
    if (!SHA256.test(e.sha256 ?? '')) problems.push(`${where}: sha256 is not 64 lowercase hex`)
    const up = upstream.get(e.fileName)
    if (!up) {
      problems.push(`${where}: no such file upstream`)
      continue
    }
    const sizeMb = Math.round(up.size / 1e6)
    if (e.sha256 !== up.sha256) {
      problems.push(`${where}: sha256 ${e.sha256} != upstream ${up.sha256}`)
      fixes.push({ e, key: 'sha256', value: `'${up.sha256}'` })
    }
    if (e.expectedSizeBytes !== up.size) {
      problems.push(`${where}: expectedSizeBytes ${e.expectedSizeBytes} != upstream ${up.size}`)
      fixes.push({ e, key: 'expectedSizeBytes', value: String(up.size) })
    }
    if (e.sizeMb !== sizeMb) {
      problems.push(`${where}: sizeMb ${e.sizeMb} != ${sizeMb}`)
      fixes.push({ e, key: 'sizeMb', value: String(sizeMb) })
    }
  }

  const listed = new Set(entries.map((e) => e.fileName))
  const extra = [...upstream.keys()].filter((f) => !listed.has(f)).sort()
  console.log(`Checked ${entries.length} catalog models against ${upstream.size} upstream files.`)
  if (extra.length) {
    console.log(`Upstream files not in the catalog (review before adding):`)
    for (const f of extra) {
      const u = upstream.get(f)
      console.log(`  ${f}  ${u.size} bytes  ${u.sha256}`)
    }
  }

  if (problems.length === 0) {
    console.log('Catalog is in sync with Hugging Face.')
    return 0
  }
  for (const p of problems) console.error(`drift: ${p}`)

  if (write && fixes.length) {
    // apply from the end of the file so earlier offsets stay valid
    const byEntry = new Map()
    for (const f of fixes) byEntry.set(f.e, [...(byEntry.get(f.e) ?? []), f])
    const ordered = [...byEntry.entries()].sort((a, b) => b[0].bodyStart - a[0].bodyStart)
    for (const [e, list] of ordered) {
      let body = e.body
      for (const f of list) {
        body = body.replace(new RegExp(`^( {4}${f.key}: ).*,$`, 'm'), `$1${f.value},`)
      }
      source = source.slice(0, e.bodyStart) + body + source.slice(e.bodyStart + e.body.length)
    }
    writeFileSync(CATALOG, source)
    console.log(`Wrote ${fixes.length} fix(es) to ${CATALOG}`)
    const unfixable = problems.length - fixes.length
    return unfixable > 0 ? 1 : 0
  }
  return 1
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(2)
  },
)
