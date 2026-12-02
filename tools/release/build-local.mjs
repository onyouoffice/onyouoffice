#!/usr/bin/env node
// Builds the unsigned release files for the current OS on this machine, the
// same way .github/workflows/release.yml does, into a directory OUTSIDE the
// repository, then writes SHA256SUMS and runs the release checks.
//
//   node tools/release/build-local.mjs [--out <dir>] [--dir] [--mac-x64]
//
//   --out <dir>  output directory (default: a new temp directory). It must not
//                be inside the repository; installers are never kept there.
//   --dir        package the unpacked app only (electron-builder --dir): a
//                quick smoke build with no installers, feeds or SHA256SUMS.
//   --mac-x64    macOS: also package the Intel build (needs the
//                x86_64-apple-darwin and aarch64-apple-darwin Rust targets).
//
// Signing credentials in the environment are dropped, so a certificate in
// this machine's keychain or an Apple notary profile cannot sign or notarize
// the build. Delete the output directory once the files are uploaded.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyReleaseDir, writeSha256Sums } from './checksums.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PLATFORM = { darwin: 'mac', win32: 'win', linux: 'linux' }[process.platform]
if (!PLATFORM) {
  console.error(`unsupported platform: ${process.platform}`)
  process.exit(2)
}

const args = process.argv.slice(2)
let out = null
let dirOnly = false
let macX64 = false
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i]
  else if (args[i] === '--dir') dirOnly = true
  else if (args[i] === '--mac-x64') macX64 = true
  else {
    console.error(`unknown argument: ${args[i]}`)
    process.exit(2)
  }
}

const version = JSON.parse(
  execFileSync(process.execPath, ['-p', 'JSON.stringify(require("./apps/shell/package.json").version)'], {
    cwd: ROOT,
    encoding: 'utf8',
  }),
)

if (out) {
  out = resolve(out)
  mkdirSync(out, { recursive: true })
} else {
  out = mkdtempSync(join(tmpdir(), `onyouoffice-${version}-${PLATFORM}-`))
}
const rel = relative(realpathSync(ROOT), realpathSync(out))
if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) {
  console.error(`refusing to build into the repository: ${out}`)
  process.exit(2)
}
if (readdirSync(out).length > 0) {
  console.error(`output directory is not empty: ${out}`)
  process.exit(2)
}

const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (/^(CSC_|WIN_CSC_|APPLE_)/.test(key)) delete env[key]
}
delete env.GENOFFICE_WIN_SIGN_MODE
delete env.ONYOU_MAC_SIGN
env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
env.BUILD_DIR = out
env.GENOFFICE_MAC_X64 = macX64 ? '1' : '0'
if (!env.ONYOU_SENTRY_DSN) {
  // without it the build has no crash-report switch (docs/RELEASING.md)
  console.warn('ONYOU_SENTRY_DSN is not set: this build cannot send crash reports')
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
function run(command, commandArgs) {
  console.log(`\n> ${command} ${commandArgs.join(' ')}`)
  execFileSync(command, commandArgs, {
    cwd: ROOT,
    env,
    stdio: 'inherit',
    // npm.cmd needs a shell on Windows; node itself must not go through one
    shell: command === npm && process.platform === 'win32',
  })
}

console.log(`Onyou Office ${version} (${PLATFORM}${macX64 ? ', with Intel' : ''}) -> ${out}`)
if (!existsSync(join(ROOT, 'node_modules'))) run(npm, ['ci'])

if (dirOnly || (PLATFORM === 'mac' && !macX64)) {
  // the root dist:mac script always builds the universal sidecar; an
  // arm64-only (or --dir) build needs just the host one from build:all
  const node = { mac: 'darwin', win: 'win32', linux: 'linux' }[PLATFORM]
  run(npm, ['run', 'notices'])
  run(process.execPath, ['tools/fetch-whisper-server.mjs', '--platform', node])
  run(npm, ['run', 'build:all'])
  if (PLATFORM === 'mac' && macX64) run(npm, ['run', 'native:build:universal', '-w', '@genoffice/sheets'])
  run(npm, ['run', `dist:${PLATFORM}`, '-w', '@genoffice/shell', '--', ...(dirOnly ? ['--dir'] : [])])
} else {
  run(npm, ['run', `dist:${PLATFORM}`])
}

if (dirOnly) {
  console.log(`\nUnpacked app in ${out} (no installers, feeds or SHA256SUMS for --dir).`)
  process.exit(0)
}

const sums = await writeSha256Sums(out)
console.log(`\nSHA256SUMS\n${sums}`)
const problems = await verifyReleaseDir(out, { version })
if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  process.exit(1)
}
console.log(`OK: release files for ${PLATFORM} are in ${out}`)
console.log('Upload them through the release workflow or attach them to the draft, then delete the directory.')
