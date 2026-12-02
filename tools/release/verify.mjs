#!/usr/bin/env node
// Checks a directory of release files: every SHA256SUMS line matches its
// file, every release file is listed, and every latest*.yml update feed names
// files that exist with the sha512 and size it records.
//
//   node tools/release/verify.mjs <dir> [--version 0.9.0] [--all-feeds]
//
// --all-feeds requires latest.yml, latest-mac.yml and latest-linux.yml, which
// is what a complete GitHub release carries (a local build has only its own).
import { resolve } from 'node:path'
import { verifyReleaseDir } from './checksums.mjs'

const args = process.argv.slice(2)
let dir = null
let version = null
let allFeeds = false
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--version') version = args[++i]
  else if (args[i] === '--all-feeds') allFeeds = true
  else if (!dir) dir = args[i]
  else {
    console.error(`unexpected argument: ${args[i]}`)
    process.exit(2)
  }
}
if (!dir) {
  console.error('usage: node tools/release/verify.mjs <dir> [--version X.Y.Z] [--all-feeds]')
  process.exit(2)
}

const problems = await verifyReleaseDir(resolve(dir), {
  version,
  requireFeeds: allFeeds ? ['latest.yml', 'latest-mac.yml', 'latest-linux.yml'] : [],
})
if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  process.exit(1)
}
console.log(`OK ${resolve(dir)}`)
