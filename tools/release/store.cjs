const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const product = require('../../packages/i18n/src/product-identity.json')
const { version } = require('../../apps/shell/package.json')
const builder = require('../../apps/shell/electron-builder.cjs')

// MSIX requires a nonzero major and reserves the last component for Store use.
function storeVersion(input) {
  const parts = input.split('.')
  if (
    parts.length !== 3 ||
    parts.some((n) => !/^(0|[1-9]\d*)$/.test(n) || +n > 65535) ||
    +parts[0] >= 65535
  ) {
    throw new Error('Invalid Store version')
  }
  return [+parts[0] + 1, parts[1], parts[2], 0].join('.')
}

function xml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function manifest(env, preview) {
  const name = preview ? 'OnyouOffice.LocalPreview' : env.STORE_IDENTITY_NAME
  const publisher = preview ? 'CN=OnyouOffice.LocalPreview' : env.STORE_PUBLISHER
  const display = preview ? product.name + ' Preview' : env.STORE_PUBLISHER_DISPLAY_NAME
  if (
    !name ||
    !/^[a-z0-9.-]{3,50}$/i.test(name) ||
    !/^CN=.+$/i.test(publisher ?? '') ||
    !display?.trim()
  ) {
    throw new Error(
      'Set STORE_IDENTITY_NAME, STORE_PUBLISHER and STORE_PUBLISHER_DISPLAY_NAME from Partner Center',
    )
  }
  const types = builder.fileAssociations
    .map(({ ext }) => {
      if (!/^[a-z0-9]+$/.test(ext)) throw new Error('Invalid document extension')
      return '<uap:FileType>.' + ext + '</uap:FileType>'
    })
    .join('')
  const title = xml(product.name + (preview ? ' Preview' : ''))
  return `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
 xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
 xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
 IgnorableNamespaces="uap rescap">
 <Identity Name="${name}" Publisher="${xml(publisher)}" Version="${storeVersion(version)}" ProcessorArchitecture="x64"/>
 <Properties><DisplayName>${title}</DisplayName><PublisherDisplayName>${xml(display)}</PublisherDisplayName><Logo>Assets\\StoreLogo.png</Logo></Properties>
 <Resources><Resource Language="en-US"/><Resource Language="ko-KR"/></Resources>
 <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
 <Applications>
  <Application Id="Office" Executable="app\\${xml(product.fileName)}.exe" EntryPoint="Windows.FullTrustApplication">
   <uap:VisualElements DisplayName="${title}" Description="${title}" BackgroundColor="transparent"
     Square150x150Logo="Assets\\Square150.png" Square44x44Logo="Assets\\Square44.png"/>
   <Extensions><uap:Extension Category="windows.fileTypeAssociation">
    <uap:FileTypeAssociation Name="officedocuments"><uap:SupportedFileTypes>${types}</uap:SupportedFileTypes></uap:FileTypeAssociation>
   </uap:Extension></Extensions>
  </Application>
 </Applications>
 <Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities>
</Package>`
}

function pack(preview) {
  const content = manifest(process.env, preview)
  if (
    process.platform !== 'win32' ||
    process.arch !== 'x64' ||
    process.env.GENOFFICE_WIN_ARM64 === '1'
  )
    throw new Error('Use Windows x64')
  const root = resolve(__dirname, '../..')
  const sdk = join(process.env['ProgramFiles(x86)'], 'Windows Kits/10/bin')
  const tool = fs
    .readdirSync(sdk)
    .filter((v) => /^10\.0\.\d+\.0$/.test(v))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    .map((v) => join(sdk, v, 'x64/MakeAppx.exe'))
    .find((p) => fs.existsSync(p))
  if (!tool) throw new Error('Install Windows SDK with MakeAppx')
  const stage = fs.mkdtempSync(join(tmpdir(), 'office-store-'))
  const out = resolve(process.env.STORE_OUTPUT_DIR || join(root, 'apps/shell/release/store'))
  const filename = product.fileName + '-' + version + '-x64' + (preview ? '-preview' : '') + '.msix'
  const target = join(out, filename)
  try {
    fs.mkdirSync(out, { recursive: true })
    if (fs.existsSync(target)) throw new Error('Store package already exists: ' + target)
    const build = join(stage, 'build')
    execFileSync(process.execPath, [join(__dirname, 'build-local.mjs'), '--dir', '--out', build], {
      cwd: root,
      stdio: 'inherit',
    })
    const layout = join(stage, 'layout')
    const app = join(layout, 'app')
    const assets = join(layout, 'Assets')
    fs.mkdirSync(assets, { recursive: true })
    fs.renameSync(join(build, 'win-unpacked'), app)
    for (const f of [
      product.fileName + '.exe',
      'resources/app.asar',
      'resources/native/xlsx-sidecar.exe',
      'resources/native/win-clipboard-helper.exe',
      'resources/whisper/whisper-server-win32-x64.exe',
    ])
      fs.accessSync(join(app, f))
    fs.rmSync(join(app, 'resources/app-update.yml'), { force: true })
    fs.writeFileSync(join(layout, 'AppxManifest.xml'), content)
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `
      $ErrorActionPreference='Stop'
      Add-Type -AssemblyName System.Drawing
      $img=[Drawing.Image]::FromFile($env:STORE_ICON)
      try {
        foreach($item in @{StoreLogo=50;Square150=150;Square44=44}.GetEnumerator()) {
          $bmp=[Drawing.Bitmap]::new($img,$item.Value,$item.Value)
          try { $bmp.Save((Join-Path $env:STORE_ASSETS ($item.Key+'.png')),[Drawing.Imaging.ImageFormat]::Png) } finally { $bmp.Dispose() }
        }
      } finally { $img.Dispose() }
    `,
      ],
      {
        env: {
          ...process.env,
          STORE_ICON: join(root, 'apps/shell/build/icon.png'),
          STORE_ASSETS: assets,
        },
        stdio: 'inherit',
      },
    )
    const packed = join(stage, filename)
    execFileSync(tool, ['pack', '/d', layout, '/p', packed, '/o'], { stdio: 'inherit' })
    const check = join(stage, 'check')
    execFileSync(tool, ['unpack', '/p', packed, '/d', check, '/o'], { stdio: 'inherit' })
    for (const f of [
      'AppxManifest.xml',
      'app/resources/app.asar',
      'app/' + product.fileName + '.exe',
    ]) {
      if (!fs.readFileSync(join(check, f)).equals(fs.readFileSync(join(layout, f))))
        throw new Error('Store round-trip mismatch: ' + f)
    }
    fs.copyFileSync(packed, target, fs.constants.COPYFILE_EXCL)
    console.log('Verified unsigned package:', target)
  } finally {
    fs.rmSync(stage, { recursive: true, force: true, maxRetries: 3 })
  }
}

if (require.main === module) {
  const args = process.argv.slice(2)
  if (args.length && (args.length !== 1 || args[0] !== '--preview'))
    throw new Error('Expected --preview or no arguments')
  pack(args[0] === '--preview')
}
module.exports = { manifest, storeVersion }
