// The app is signed and notarized before the disk image is built.
const { execFileSync, spawnSync } = require('node:child_process')
const { notarizationArgs, verifyDeveloperId } = require('./mac-release.cjs')

exports.default = function (result) {
  if (process.platform !== 'darwin') return []
  const release = Boolean(process.env.ONYOU_MAC_RELEASE_VERSION)
  if (!release && process.env.ONYOU_MAC_SIGN !== '1') return []
  const images = result.artifactPaths.filter((file) => file.endsWith('.dmg'))
  if (!images.length) {
    if (release) throw new Error('The macOS release build did not produce a DMG')
    return []
  }
  const credentials = notarizationArgs()
  if (!credentials) {
    if (release) throw new Error('Configure Apple notarization credentials')
    console.warn('[notarize] no Apple credentials in the environment; skipped DMG notarization')
    return []
  }
  for (const file of images) {
    if (release) verifyDeveloperId(file)
    // Avoid execFileSync here: on failure it includes the credential arguments in its error.
    const result = spawnSync('/usr/bin/xcrun', [
      'notarytool', 'submit', file, ...credentials, '--wait', '--output-format', 'json',
    ], { encoding: 'utf8' })
    let submission
    try {
      submission = JSON.parse(result.stdout)
    } catch {
      // CLI output may be unavailable if authentication or execution failed.
    }
    if (result.status !== 0 || submission?.status !== 'Accepted') {
      const id = /^[a-f0-9-]{36}$/i.test(submission?.id ?? '') ? ` (submission ${submission.id})` : ''
      throw new Error(`Apple did not accept notarization for ${file}${id}`)
    }
    execFileSync('/usr/bin/xcrun', ['stapler', 'staple', file], { stdio: 'inherit' })
    execFileSync('/usr/bin/xcrun', ['stapler', 'validate', file], { stdio: 'inherit' })
  }
  return []
}
