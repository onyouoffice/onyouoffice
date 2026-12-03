const { execFileSync, spawnSync } = require('node:child_process')
const { accessSync, constants } = require('node:fs')
const { dirname, join } = require('node:path')

// Match the credential order in the pinned electron-builder MacTargetHelper.
function notarizationArgs(env = process.env) {
  const {
    APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID,
    APPLE_API_KEY, APPLE_API_KEY_ID, APPLE_API_ISSUER,
    APPLE_KEYCHAIN, APPLE_KEYCHAIN_PROFILE,
  } = env

  if (APPLE_ID || APPLE_APP_SPECIFIC_PASSWORD) {
    if (!APPLE_ID || !APPLE_APP_SPECIFIC_PASSWORD || !APPLE_TEAM_ID) {
      throw new Error('Set APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID together')
    }
    return ['--apple-id', APPLE_ID, '--password', APPLE_APP_SPECIFIC_PASSWORD, '--team-id', APPLE_TEAM_ID]
  }
  if (APPLE_API_KEY || APPLE_API_KEY_ID || APPLE_API_ISSUER) {
    if (!APPLE_API_KEY || !APPLE_API_KEY_ID || !APPLE_API_ISSUER) {
      throw new Error('Set APPLE_API_KEY, APPLE_API_KEY_ID and APPLE_API_ISSUER together')
    }
    try {
      accessSync(APPLE_API_KEY, constants.R_OK)
    } catch {
      throw new Error('APPLE_API_KEY must point to a readable .p8 file')
    }
    return ['--key', APPLE_API_KEY, '--key-id', APPLE_API_KEY_ID, '--issuer', APPLE_API_ISSUER]
  }
  if (APPLE_KEYCHAIN_PROFILE) {
    return [
      ...(APPLE_KEYCHAIN ? ['--keychain', APPLE_KEYCHAIN] : []),
      '--keychain-profile', APPLE_KEYCHAIN_PROFILE,
    ]
  }
  return null
}

function signingTeam(env = process.env) {
  if (!/^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID ?? '')) {
    throw new Error('Set APPLE_TEAM_ID to the expected Developer ID signing team')
  }
  return env.APPLE_TEAM_ID
}

function assertReleaseVersion(version) {
  const { version: packageVersion } = require('../package.json')
  if (version !== packageVersion) {
    throw new Error(`macOS release version ${version ?? '(unset)'} does not match apps/shell/package.json (${packageVersion})`)
  }
}

function preflight(env = process.env) {
  if (process.platform !== 'darwin') throw new Error('Use a macOS host for the macOS release build')
  const team = signingTeam(env)
  if (!notarizationArgs(env)) throw new Error('Configure Apple notarization credentials')
  if (spawnSync('/usr/bin/xcrun', ['notarytool', '--version']).status !== 0) {
    throw new Error('Select an Xcode installation with notarytool')
  }
  if (env.CSC_LINK) {
    if (env.CSC_KEY_PASSWORD === undefined) throw new Error('Set CSC_KEY_PASSWORD for the signing certificate import')
  } else {
    const identities = spawnSync('/usr/bin/security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' })
    const matches = identities.stdout?.split('\n').some((line) =>
      line.includes('"Developer ID Application: ') && line.endsWith(`(${team})"`),
    )
    if (identities.status !== 0 || !matches) {
      throw new Error('Install a valid Developer ID Application certificate and private key for the expected team')
    }
  }
}

function verifyDeveloperId(file) {
  const team = signingTeam()
  const signature = spawnSync('/usr/bin/codesign', ['--display', '--verbose=4', file], { encoding: 'utf8' })
  const details = signature.stderr ?? ''
  if (signature.status !== 0 || !details.includes(`\nTeamIdentifier=${team}\n`) ||
      !/^Authority=Developer ID Application: /m.test(details)) {
    throw new Error(`Expected a Developer ID Application signature for the configured team on ${file}`)
  }
}

function verifySignedApp({ packager, appOutDir }) {
  const resources = packager.getResourcesDir(appOutDir)
  const app = dirname(dirname(resources))
  for (const relativePath of ['native/xlsx-sidecar', 'ocr/vision-ocr']) {
    const file = join(resources, relativePath)
    execFileSync('/usr/bin/codesign', ['--verify', '--strict', file])
    verifyDeveloperId(file)
  }
  execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
  verifyDeveloperId(app)
  execFileSync('/usr/bin/xcrun', ['stapler', 'validate', app])
}

module.exports = { assertReleaseVersion, notarizationArgs, preflight, signingTeam, verifyDeveloperId, verifySignedApp }
