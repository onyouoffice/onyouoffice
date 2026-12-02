// Builds the shipped document templates (skills/templates/<id>/) with our own
// engines, and their gallery thumbnails.
//
// Layout of one template (the shell reads it in apps/shell/src/main/templates.ts):
//   SKILL.md            frontmatter: name (= folder, "template-" prefix), description,
//                       category, kind (docx|xlsx|pptx), file, title, lang, prompt,
//                       metadata.version; the body is the guidance the AI panel attaches
//   source/<stem>.*     what the file is built from: .md/.html -> docx,
//                       .json/.csv -> xlsx, .spec.json or a spec directory -> pptx
//   source/<stem>.ops.json  optional: formatting ops applied to the built file in place
//                       (`docs apply` / `sheet apply`, see `onyouoffice guide docs|sheets`);
//                       a docx gets tools/template-design/docx.ops.json first, so every
//                       Word template shares one design system. The file is an array of
//                       ops, or { "batches": [[...], [...]] } for ops that must run apart.
//                       In a docx batch, { "$block": "<regex>" } becomes the index of the
//                       first block whose text matches and { "$blocks": "<regex>" } the
//                       indexes of all of them, read from the document before that batch;
//                       no match fails the build.
//   templates/<file>    the built document Home copies into a new, untitled one
//   thumbnail.png       first page, rendered by the app (`render`), shown on the card
// locales/<lang>.json carries per-language title/description/prompt.
//
// Usage:
//   node tools/build-templates.mjs                 rebuild every template file from source/
//   node tools/build-templates.mjs --thumbnails    also render thumbnail.png (needs a built
//                                                  app: `npm run build:all`, it runs Electron)
//   node tools/build-templates.mjs --only <id>     one template
// The CLI must be built first (`npm run build -w @genoffice/cli`). Workbooks keep their
// formula results only when the xlsx engine is found (a built xlsx-sidecar, or
// XLSX_SIDECAR_PATH pointing at one); without it Excel recalculates on open.
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TEMPLATES = join(ROOT, 'skills', 'templates')
const CLI = join(ROOT, 'packages', 'cli', 'dist', 'onyouoffice.cjs')
const DESIGN = join(ROOT, 'tools', 'template-design')
/** pixels per PDF point: an A4 page renders about 300 px wide, plenty for a card */
const THUMB_SCALE = '0.5'

const args = process.argv.slice(2)
const thumbnails = args.includes('--thumbnails')
const onlyAt = args.indexOf('--only')
const only = onlyAt >= 0 ? args[onlyAt + 1] : null

if (!existsSync(CLI)) {
  console.error(`CLI not built: ${CLI}\nRun: npm run build -w @genoffice/cli`)
  process.exit(2)
}

function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  const out = {}
  for (const line of (m?.[1] ?? '').split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_.-]+):[ \t]*(.*)$/.exec(line)
    if (kv) out[kv[1]] = kv[2].trim()
  }
  return out
}

function cli(argv) {
  const r = spawnSync(process.execPath, [CLI, ...argv, '--json'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (r.status !== 0) throw new Error(`onyouoffice ${argv.join(' ')}\n${r.stdout}${r.stderr}`)
  return r.stdout
}

function buildArgs(kind, source) {
  if (kind === 'pptx') return ['--spec', source]
  return kind === 'docx' ? ['--from', source, '--no-generator-fields'] : ['--from', source]
}

function findSource(dir, kind) {
  const src = join(dir, 'source')
  if (!existsSync(src)) return null
  const want = { docx: /\.(md|html)$/i, xlsx: /\.(json|csv)$/i, pptx: /\.spec\.json$/i }[kind]
  const name = readdirSync(src)
    .sort()
    .find((n) => want.test(n) && !/\.ops\.json$/i.test(n))
  if (name) return join(src, name)
  // a deck spec may also be a directory of one-page specs
  return kind === 'pptx' && existsSync(join(src, 'spec')) ? join(src, 'spec') : null
}

/** an ops file as a list of batches */
function readBatches(file) {
  const parsed = JSON.parse(readFileSync(file, 'utf8'))
  if (Array.isArray(parsed)) return [parsed]
  if (Array.isArray(parsed?.batches)) return parsed.batches
  throw new Error(`${file}: expected an array of ops or { "batches": [...] }`)
}

/** replace { $block } / { $blocks } markers with indexes of the blocks whose text matches */
function resolveBlocks(value, blocks) {
  if (Array.isArray(value)) return value.map((v) => resolveBlocks(v, blocks))
  if (!value || typeof value !== 'object') return value
  const keys = Object.keys(value)
  if (keys.length === 1 && (keys[0] === '$block' || keys[0] === '$blocks')) {
    const re = new RegExp(value[keys[0]])
    const hits = blocks.filter((b) => re.test(b.text ?? '')).map((b) => b.index)
    if (hits.length === 0) throw new Error(`no block matches /${re.source}/`)
    return keys[0] === '$block' ? hits[0] : hits
  }
  return Object.fromEntries(keys.map((k) => [k, resolveBlocks(value[k], blocks)]))
}

function applyOps(kind, file, batches) {
  const tmp = mkdtempSync(join(tmpdir(), 'onyou-template-ops-'))
  try {
    batches.forEach((batch, i) => {
      let ops = batch
      if (kind === 'docx' && JSON.stringify(batch).includes('"$block')) {
        const read = JSON.parse(cli(['docs', 'read', file, '--full']))
        ops = resolveBlocks(batch, read.detail.items)
      }
      const opsFile = join(tmp, `batch-${i}.json`)
      writeFileSync(opsFile, JSON.stringify(ops))
      cli([kind === 'docx' ? 'docs' : 'sheet', 'apply', file, '--ops', opsFile])
    })
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

let failed = 0
for (const id of readdirSync(TEMPLATES).sort()) {
  if (!id.startsWith('template-') || (only && id !== only)) continue
  const dir = join(TEMPLATES, id)
  try {
    const fm = frontmatter(readFileSync(join(dir, 'SKILL.md'), 'utf8'))
    if (fm.name !== id) throw new Error(`frontmatter name "${fm.name}" must equal the folder`)
    if (!['docx', 'xlsx', 'pptx'].includes(fm.kind)) throw new Error(`bad kind "${fm.kind}"`)
    if (!fm.file?.endsWith(`.${fm.kind}`)) throw new Error(`file must be a .${fm.kind}`)
    const out = join(dir, fm.file)
    const source = findSource(dir, fm.kind)
    if (source) {
      const created = JSON.parse(
        cli(['create', '--type', fm.kind, ...buildArgs(fm.kind, source), '--out', out, '--force']),
      )
      // a workbook should ship with its formula results, so the thumbnail and a
      // viewer that does not recalculate show numbers: that needs the xlsx engine
      if (created.warnings?.some((w) => w.code === 'formulas_not_cached')) {
        console.warn(
          `${id}: formula results not cached (xlsx engine not found; set XLSX_SIDECAR_PATH)`,
        )
      }
      const stem = source.replace(/\.(md|html|json|csv)$/i, '').replace(/\.spec$/i, '')
      const own = `${stem}.ops.json`
      if (fm.kind !== 'pptx' && existsSync(own)) {
        const shared = join(DESIGN, `${fm.kind}.ops.json`)
        const batches = [...(existsSync(shared) ? readBatches(shared) : []), ...readBatches(own)]
        applyOps(fm.kind, out, batches)
      }
      console.log(`built ${id}/${fm.file}`)
    } else if (!existsSync(out)) {
      throw new Error(`no source/ to build ${fm.file} from, and no built file`)
    }
    if (thumbnails) {
      const tmp = mkdtempSync(join(tmpdir(), 'onyou-template-thumb-'))
      try {
        cli(['render', out, '--out', tmp, '--page', '1', '--scale', THUMB_SCALE])
        const png = readdirSync(tmp).find((n) => n.endsWith('.png'))
        if (!png) throw new Error('render wrote no PNG')
        copyFileSync(join(tmp, png), join(dir, 'thumbnail.png'))
        console.log(`thumbnail ${id}/thumbnail.png`)
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    }
  } catch (err) {
    failed++
    console.error(`${id}: ${err instanceof Error ? err.message : String(err)}`)
  }
}
process.exit(failed ? 1 : 0)
