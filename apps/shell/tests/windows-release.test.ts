import { createRequire } from 'node:module'
import { basename } from 'node:path'
import { expect, it, vi } from 'vitest'

const { signingOptions, configureWindowsRelease } = createRequire(import.meta.url)(
  '../build/windows-release.cjs',
)
const env = {
  ONYOU_SIGN_ENDPOINT: 'https://eus.codesigning.azure.net/',
  ONYOU_SIGN_PROFILE: 'public-test',
  ONYOU_SIGN_ACCOUNT: 'test-account',
  ONYOU_SIGN_PUBLISHER: 'Example Publisher',
}
function fixture() {
  const config = {
    win: {},
    afterSign: vi.fn(),
    afterAllArtifactBuild: vi.fn((_result: { artifactPaths: string[] }) => []),
  }
  const check = vi.fn()
  const signIf = vi.fn(async (_file: string) => true)
  const context = {
    electronPlatformName: 'win32',
    appOutDir: 'app',
    packager: {
      appInfo: { productFilename: 'Office' },
      getResourcesDir: () => 'resources',
      signIf,
    },
  }
  configureWindowsRelease(config, env, check)
  return { config, context, check, signIf }
}

it('requires a complete Azure profile and Microsoft endpoint', () => {
  for (const key of Object.keys(env)) expect(() => signingOptions({ ...env, [key]: '' })).toThrow()
  expect(() =>
    signingOptions({ ...env, ONYOU_SIGN_ENDPOINT: env.ONYOU_SIGN_ENDPOINT + 'extra' }),
  ).toThrow()
})

it('signs packaged helpers and verifies the app and installer before returning artifacts', async () => {
  const { config, context, check, signIf } = fixture()
  expect(config.win).toMatchObject({
    forceCodeSigning: true,
    azureSignOptions: { fileDigest: 'SHA256' },
  })
  await config.afterSign(context)
  expect(signIf.mock.calls.map(([file]) => basename(file))).toEqual([
    'xlsx-sidecar.exe',
    'win-clipboard-helper.exe',
    'whisper-server-win32-x64.exe',
  ])
  config.afterAllArtifactBuild({ artifactPaths: ['setup.exe', 'setup.exe.blockmap'] })
  expect(check.mock.calls.map(([file]) => basename(file))).toEqual([
    'Office.exe',
    'xlsx-sidecar.exe',
    'win-clipboard-helper.exe',
    'whisper-server-win32-x64.exe',
    'setup.exe',
  ])
})

it('stops on an unsigned helper, missing installer or failed verification', async () => {
  const { config, context, check, signIf } = fixture()
  signIf.mockResolvedValueOnce(false)
  await expect(config.afterSign(context)).rejects.toThrow('Unsigned')
  expect(() => config.afterAllArtifactBuild({ artifactPaths: [] })).toThrow('Missing')
  expect(() => config.afterAllArtifactBuild({ artifactPaths: ['setup.exe'] })).toThrow(
    'not verified',
  )
  await config.afterSign(context)
  check.mockImplementation(() => {
    throw new Error('Untrusted')
  })
  expect(() => config.afterAllArtifactBuild({ artifactPaths: ['setup.exe'] })).toThrow('Untrusted')
})
