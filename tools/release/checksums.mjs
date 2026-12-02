// Shared helpers for the release scripts: SHA256SUMS (sha256sum format) and
// the electron-updater feeds (latest.yml, latest-mac.yml, latest-linux.yml).
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Files that belong in a release, by name. Unpacked app folders and
 *  builder logs (builder-debug.yml, builder-effective-config.yaml) do not. */
export const RELEASE_FILE = /(\.(dmg|zip|exe|AppImage|deb|rpm|blockmap)|^latest(-[a-z0-9]+)?\.yml)$/

export function releaseFiles(dir) {
  return readdirSync(dir)
    .filter((name) => RELEASE_FILE.test(name) && statSync(join(dir, name)).isFile())
    .sort()
}

export function hashFile(path, algorithm, encoding = 'hex') {
  return new Promise((resolve, reject) => {
    const hash = createHash(algorithm)
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest(encoding)))
  })
}

/** Writes dir/SHA256SUMS for every release file and returns its text. */
export async function writeSha256Sums(dir) {
  const lines = []
  for (const name of releaseFiles(dir)) {
    lines.push(`${await hashFile(join(dir, name), 'sha256')}  ${name}`)
  }
  if (lines.length === 0) throw new Error(`no release files in ${dir}`)
  const text = `${lines.join('\n')}\n`
  writeFileSync(join(dir, 'SHA256SUMS'), text)
  return text
}

/** Parses the subset of the electron-builder feed format the checks need. */
export function parseFeed(text) {
  const feed = { version: null, files: [] }
  let current = null
  for (const raw of text.split(/\r?\n/)) {
    const top = /^version:\s*['"]?([^'"\s]+)['"]?\s*$/.exec(raw)
    if (top) feed.version = top[1]
    const url = /^\s*-\s*url:\s*['"]?(.+?)['"]?\s*$/.exec(raw)
    if (url) {
      current = { url: url[1], sha512: null, size: null }
      feed.files.push(current)
      continue
    }
    if (!current) continue
    const sha = /^\s+sha512:\s*['"]?(\S+?)['"]?\s*$/.exec(raw)
    if (sha) current.sha512 = sha[1]
    const size = /^\s+size:\s*(\d+)\s*$/.exec(raw)
    if (size) current.size = Number(size[1])
    if (/^\S/.test(raw)) current = null
  }
  return feed
}

/** Returns a list of problems with dir; empty means the release checks out. */
export async function verifyReleaseDir(dir, { version, requireFeeds = [] } = {}) {
  const problems = []
  const sumsPath = join(dir, 'SHA256SUMS')
  if (!existsSync(sumsPath)) {
    problems.push('SHA256SUMS is missing')
  } else {
    const listed = new Set()
    for (const line of readFileSync(sumsPath, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(line)
      if (!m) {
        problems.push(`SHA256SUMS: malformed line: ${line}`)
        continue
      }
      const [, want, name] = m
      listed.add(name)
      const path = join(dir, name)
      if (!existsSync(path)) {
        problems.push(`SHA256SUMS lists ${name}, which is missing`)
        continue
      }
      const got = await hashFile(path, 'sha256')
      if (got !== want) problems.push(`${name}: sha256 ${got} does not match SHA256SUMS`)
    }
    for (const name of releaseFiles(dir)) {
      if (!listed.has(name)) problems.push(`${name} is not in SHA256SUMS`)
    }
  }
  const feeds = releaseFiles(dir).filter((name) => name.endsWith('.yml'))
  for (const name of requireFeeds) {
    if (!feeds.includes(name)) problems.push(`update feed ${name} is missing`)
  }
  if (feeds.length === 0) problems.push('no update feed (latest*.yml)')
  for (const name of feeds) {
    const feed = parseFeed(readFileSync(join(dir, name), 'utf8'))
    if (version && feed.version !== version) {
      problems.push(`${name}: version ${feed.version} is not ${version}`)
    }
    if (feed.files.length === 0) problems.push(`${name}: lists no files`)
    for (const file of feed.files) {
      const path = join(dir, file.url)
      if (!existsSync(path)) {
        problems.push(`${name}: ${file.url} is missing`)
        continue
      }
      if (file.size !== null && statSync(path).size !== file.size) {
        problems.push(`${name}: ${file.url} size differs from the feed`)
      }
      if (file.sha512 !== null && (await hashFile(path, 'sha512', 'base64')) !== file.sha512) {
        problems.push(`${name}: ${file.url} sha512 differs from the feed`)
      }
    }
  }
  return problems
}
