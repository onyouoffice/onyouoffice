const { execFileSync } = require('node:child_process')
const { join } = require('node:path')

function signingOptions(env) {
  const endpoint = env.ONYOU_SIGN_ENDPOINT
  if (!/^https:\/\/[a-z0-9-]+\.codesigning\.azure\.net\/?$/i.test(endpoint ?? '')) {
    throw new Error('Set ONYOU_SIGN_ENDPOINT to an Azure Artifact Signing endpoint')
  }
  for (const name of ['ONYOU_SIGN_ACCOUNT', 'ONYOU_SIGN_PROFILE']) {
    if (!/^[a-z0-9-]+$/i.test(env[name] ?? '')) throw new Error('Missing or invalid ' + name)
  }
  const publisherName = env.ONYOU_SIGN_PUBLISHER?.trim()
  if (!publisherName) throw new Error('Set ONYOU_SIGN_PUBLISHER to the expected certificate name')
  return {
    endpoint,
    codeSigningAccountName: env.ONYOU_SIGN_ACCOUNT,
    certificateProfileName: env.ONYOU_SIGN_PROFILE,
    publisherName,
    fileDigest: 'SHA256',
    timestampDigest: 'SHA256',
    timestampRfc3161: 'http://timestamp.acs.microsoft.com',
  }
}

function verify(file, publisher) {
  // Pass the path and publisher as data, including when either contains quotes.
  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `
    $ErrorActionPreference = 'Stop'
    $signature = Get-AuthenticodeSignature -LiteralPath $env:VERIFY_FILE
    if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) { exit 1 }
    if ($signature.SignerCertificate.GetNameInfo('SimpleName', $false) -ne $env:VERIFY_PUBLISHER) { exit 1 }
  `,
    ],
    { env: { ...process.env, VERIFY_FILE: file, VERIFY_PUBLISHER: publisher } },
  )
}

function configureWindowsRelease(config, env, check = verify) {
  const options = signingOptions(env)
  config.win.azureSignOptions = options
  config.win.forceCodeSigning = true
  let appVerified = false
  const previousAfterSign = config.afterSign
  const previousAfterBuild = config.afterAllArtifactBuild
  config.afterSign = async (context) => {
    await previousAfterSign(context)
    if (context.electronPlatformName !== 'win32') return
    appVerified = false
    const { packager, appOutDir } = context
    check(join(appOutDir, packager.appInfo.productFilename + '.exe'), options.publisherName)
    // electron-builder does not recurse into extraResources.
    const resources = packager.getResourcesDir(appOutDir)
    for (const relative of [
      'native/xlsx-sidecar.exe',
      'native/win-clipboard-helper.exe',
      'whisper/whisper-server-win32-x64.exe',
    ]) {
      const file = join(resources, relative)
      if (!(await packager.signIf(file))) throw new Error('Unsigned Windows helper: ' + relative)
      check(file, options.publisherName)
    }
    appVerified = true
  }
  config.afterAllArtifactBuild = (result) => {
    const installers = result.artifactPaths.filter((file) => /\.exe$/i.test(file))
    if (!installers.length) throw new Error('Missing Windows installer')
    if (!appVerified) throw new Error('Windows app signature was not verified')
    for (const file of installers) check(file, options.publisherName)
    return previousAfterBuild(result)
  }
}

module.exports = { configureWindowsRelease, signingOptions }
