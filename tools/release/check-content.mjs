// Release-only checks use Node built-ins so the prepare job needs no installation.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const read = (file) => readFileSync(resolve(root, file), 'utf8')
const { version } = JSON.parse(read('apps/shell/package.json'))
const lock = JSON.parse(read('package-lock.json'))
const problems = []
function check(ok, message) {
  if (!ok) problems.push(message)
}
for (const dir of ['apps/shell', 'packages/cli']) {
  const pkg = JSON.parse(read(dir + '/package.json'))
  check(pkg.version === lock.packages[dir]?.version, dir + ' differs from the lockfile')
}
const notes = read('docs/RELEASE-NOTES.md')
check(
  notes.startsWith('# Onyou Office ' + version + '\n'),
  'Release notes need the current app version',
)
for (const item of ['## 한국어', 'SHA256SUMS', '/blob/v' + version + '/docs/DEMO.md']) {
  check(notes.includes(item), 'Release notes missing ' + item)
}
const files = [
  'README.md',
  ...readdirSync(resolve(root, 'docs/i18n'))
    .filter((name) => /^README\..+\.md$/.test(name))
    .sort()
    .map((name) => 'docs/i18n/' + name),
]
const screens = [
  'home-office-makeover.webp',
  'docs.webp',
  'sheets.webp',
  'slides.webp',
  'compare-changes.webp',
  'template-fill.webp',
  'dark-mode.webp',
]
const downloads = ['home-office-makeover.mp4', 'home-office-makeover-samples.zip']
const media = [...screens, ...downloads, 'hero-chat.webp']
const guide = 'docs/DEMO.md'
const destination = (file, url) => resolve(root, dirname(file), url.split(/[?#]/)[0])
const expected = files.map((file) => resolve(root, file))
for (const file of [...files, guide]) {
  const s = read(file)
  const links = new Set()
  for (const [, url] of s.matchAll(/(?:\]\(|src="|srcset="|href=")([^\s")]+)/g)) {
    if (/^(?:https?:|mailto:|#)/.test(url)) continue
    const path = destination(file, url)
    links.add(path)
    check(existsSync(path), file + ' missing link ' + url)
  }
  for (const asset of media)
    check(links.has(resolve(root, 'docs/assets/readme', asset)), file + ' missing ' + asset)
  if (file === guide) continue
  check(links.has(resolve(root, guide)), file + ' missing English demo guide')
  const languages = new Set([
    resolve(root, file),
    ...Array.from(s.matchAll(/href="([^"]*README[^"]*\.md)"/g), (m) => destination(file, m[1])),
  ])
  check(
    languages.size === files.length && expected.every((path) => languages.has(path)),
    file + ' language navigation differs',
  )
  const images = Array.from(
    s.matchAll(/<img src="[^"]*assets\/readme\/([^"]+)" alt="[^"]+"/g),
    (m) => m[1],
  )
  check(images.join() === screens.join(), file + ' missing a screenshot or alt text, or order differs')
  check(
    (s.match(/^## /gm) || []).length === (read('README.md').match(/^## /gm) || []).length,
    file + ' section count differs',
  )
  for (const url of [
    '/releases/latest/download/SHA256SUMS',
    '/onyouoffice/onyouoffice/releases/latest)',
    'AGPL-3.0-only',
  ])
    check(s.includes(url), file + ' missing ' + url)
}
function validHeader(name, bytes) {
  if (name.endsWith('.zip')) return bytes.readUInt32LE(0) === 0x04034b50
  if (name.endsWith('.mp4')) return bytes.toString('ascii', 4, 8) === 'ftyp'
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
}
const hashes = Object.fromEntries(
  media.map((name) => {
    const bytes = readFileSync(resolve(root, 'docs/assets/readme', name))
    check(bytes.length > 1024 && validHeader(name, bytes), 'Bad media file ' + name)
    return [name, createHash('sha256').update(bytes).digest('hex')]
  }),
)
const record = 'docs/assets/readme/release.json'
const snapshot = {
  version,
  languages: files.map((f) => (f === 'README.md' ? 'en' : f.split('.')[1])),
  sha256: hashes,
}
if (process.argv[2] === '--record' && !problems.length)
  writeFileSync(resolve(root, record), JSON.stringify(snapshot, null, 2) + '\n')
const previous = existsSync(resolve(root, record)) ? JSON.parse(read(record)) : { sha256: {} }
check(previous.version === version, 'Review screenshots and demo for ' + version)
check(
  JSON.stringify(previous.languages) === JSON.stringify(snapshot.languages),
  'Language set changed since review',
)
for (const name of media)
  check(previous.sha256[name] === hashes[name], name + ' changed since review')
if (problems.length) {
  console.error(problems.join('\n'))
  process.exitCode = 1
} else
  console.log(
    'Verified ' +
      version +
      ' across ' +
      files.length +
      ' READMEs, one English guide, ' +
      media.length +
      ' media assets and release notes.',
  )
