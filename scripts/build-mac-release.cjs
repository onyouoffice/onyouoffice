const { spawnSync } = require('node:child_process')
const { assertReleaseVersion, preflight } = require('../apps/shell/build/mac-release.cjs')

try {
  const [version, ...extra] = process.argv.slice(2)
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '') || extra.length) {
    throw new Error('Usage: npm run dist:mac:release -- MAJOR.MINOR.PATCH')
  }
  assertReleaseVersion(version)
  preflight()
  const result = spawnSync('npm', ['run', 'dist:mac'], {
    env: { ...process.env, ONYOU_MAC_SIGN: '1', ONYOU_MAC_RELEASE_VERSION: version },
    stdio: 'inherit',
  })
  if (result.error) throw new Error('Could not start the macOS build')
  process.exitCode = result.status ?? 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
