// Ported from the earlier agent panel work: strict detection of an official
// Claude Code install. Commands and the manifest fetch are faked; nothing is
// installed or run, and the home directory is a temporary folder.
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveVerifiedClaudeExecutable } from '../../src/main/ai-subscription/claude-executable'

const { exec } = vi.hoisted(() => ({ exec: vi.fn() }))
vi.mock('node:child_process', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:child_process')>()),
  execFile: Object.assign(() => undefined, {
    [Symbol.for('nodejs.util.promisify.custom')]: exec,
  }),
}))

describe.skipIf(process.platform === 'win32')('Claude executable detection on Unix', () => {
  let home: string
  let launcher: string
  let binary: string
  const manifestUrl = 'https://downloads.claude.ai/claude-code-releases/2.1.333/manifest.json'
  const newChecksum = 'a'.repeat(64)
  const fetchManifest = vi.fn<typeof fetch>()
  const signer = 'Identifier=com.anthropic.claude-code\nTeamIdentifier=Q6L2SF6YDW\n'
  const releaseChecksum = '5b8214f8f082f3187420b27b4063b9b4f4d9412cd66ea436d6d1966ad582700f'

  async function install(target = binary, link = launcher) {
    await mkdir(dirname(target), { recursive: true })
    await mkdir(dirname(link), { recursive: true })
    await writeFile(target, 'fixture', { mode: 0o755 })
    await symlink(target, link)
  }

  function detect() {
    return resolveVerifiedClaudeExecutable({
      home,
      platform: 'darwin',
      userData: join(home, 'user-data'),
    })
  }

  function manifestResponse(url = manifestUrl, arm64Checksum = newChecksum, version = '2.1.333') {
    const response = Response.json({
      version,
      platforms: {
        'darwin-arm64': { checksum: arm64Checksum, size: 383795280 },
        'darwin-x64': { checksum: 'b'.repeat(64), size: 383795280 },
      },
    })
    return Object.defineProperty(response, 'url', { value: url })
  }

  function mockMacCommands({
    display = signer,
    strictFailure = false,
    checksum = releaseChecksum,
    version = '2.1.332 (Claude Code)',
    target = binary,
    archLine = false,
    architecture = 'arm64',
    strictDiagnostic = 'invalid signature (code or signature have been modified)',
  } = {}) {
    exec.mockImplementation(async (file: string, args: string[]) => {
      if (file === '/usr/bin/codesign' && args[0] === '-dv') {
        return {
          stdout: '',
          stderr: `Executable=${target}\nFormat=Mach-O thin (${architecture})\n${display}`,
        }
      }
      if (file === '/usr/bin/codesign' && args.includes('--strict')) {
        if (strictFailure) {
          throw Object.assign(new Error('codesign failed'), {
            code: 1,
            stderr: `${target}: ${strictDiagnostic}\n${archLine ? `In architecture: ${architecture}\n` : ''}`,
          })
        }
        return { stdout: '', stderr: '' }
      }
      if (file === '/usr/bin/shasum') return { stdout: `${checksum}  ${target}\n`, stderr: '' }
      if (file === target && args[0] === '--version') return { stdout: `${version}\n`, stderr: '' }
      throw new Error(`Unexpected command ${file} ${args.join(' ')}`)
    })
  }

  beforeEach(async () => {
    home = await mkdtemp(join(await realpath(tmpdir()), 'onyou-claude-detect-'))
    launcher = join(home, '.local/bin/claude')
    binary = join(home, '.local/share/claude/versions/2.1.332')
    exec.mockReset()
    fetchManifest.mockReset().mockRejectedValue(new TypeError('offline'))
    vi.stubGlobal('fetch', fetchManifest)
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    await rm(home, { recursive: true, force: true })
  })

  it.each([false, true])(
    'accepts a checksum-verified release after the modified-signature error (architecture line: %s)',
    async (archLine) => {
      await install()
      mockMacCommands({ strictFailure: true, archLine })
      const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined)

      await expect(detect()).resolves.toBe(binary)
      expect(debug).toHaveBeenCalled()
      expect(exec).toHaveBeenLastCalledWith(
        binary,
        ['--version'],
        expect.objectContaining({
          timeout: expect.any(Number),
        }),
      )
    },
  )

  it.each([
    ['arm64', newChecksum],
    ['x86_64', 'b'.repeat(64)],
  ])(
    'accepts a new %s release with a matching official manifest',
    async (architecture, checksum) => {
      binary = join(dirname(binary), '2.1.333')
      await install()
      mockMacCommands({ strictFailure: true, checksum, architecture })
      fetchManifest.mockResolvedValueOnce(manifestResponse())

      await expect(detect()).resolves.toBe(binary)
      expect(fetchManifest).toHaveBeenCalledExactlyOnceWith(
        manifestUrl,
        expect.objectContaining({
          redirect: 'manual',
          credentials: 'omit',
          signal: expect.any(AbortSignal),
        }),
      )
    },
  )

  it('rejects a checksum matching the wrong architecture in the manifest', async () => {
    binary = join(dirname(binary), '2.1.333')
    await install()
    mockMacCommands({ strictFailure: true, checksum: 'b'.repeat(64) })
    fetchManifest.mockResolvedValueOnce(manifestResponse())

    await expect(detect()).rejects.toMatchObject({ code: 'unverified' })
    expect(exec).not.toHaveBeenCalledWith(binary, ['--version'], expect.anything())
    await expect(detect()).rejects.toMatchObject({ code: 'unverified' })
  })

  it('verifies a release offline after matching its official manifest', async () => {
    binary = join(dirname(binary), '2.1.333')
    await install()
    mockMacCommands({ strictFailure: true, checksum: newChecksum })
    fetchManifest.mockResolvedValueOnce(manifestResponse())

    await expect(detect()).resolves.toBe(binary)
    await expect(
      readFile(
        join(home, 'user-data', 'claude-release-checksums', 'darwin-arm64', '2.1.333'),
        'utf8',
      ),
    ).resolves.toBe(newChecksum)
    await expect(detect()).resolves.toBe(binary)
  })

  it('rejects a fresh manifest mismatch even when the binary matches the cached checksum', async () => {
    binary = join(dirname(binary), '2.1.333')
    await install()
    mockMacCommands({ strictFailure: true, checksum: newChecksum })
    fetchManifest.mockResolvedValueOnce(manifestResponse())
    await expect(detect()).resolves.toBe(binary)

    fetchManifest.mockResolvedValueOnce(manifestResponse(manifestUrl, '0'.repeat(64)))
    await expect(detect()).rejects.toMatchObject({ code: 'unverified' })
  })

  it('rejects an unrelated signature failure before making a request', async () => {
    await install()
    mockMacCommands({
      strictFailure: true,
      strictDiagnostic: 'code failed to satisfy specified code requirement(s)',
    })

    await expect(detect()).rejects.toMatchObject({ code: 'missing' })
    expect(fetchManifest).not.toHaveBeenCalled()
  })

  it.each([
    [
      'a redirect',
      () =>
        Object.defineProperty(Response.redirect('https://example.test/manifest.json'), 'url', {
          value: 'https://downloads.claude.ai/claude-code-releases/2.1.332/manifest.json',
        }),
    ],
    [
      'an unexpected host',
      () => manifestResponse('https://example.test/manifest.json', releaseChecksum, '2.1.332'),
    ],
  ])('refuses %s even for a bundled checksum', async (_kind, response) => {
    await install()
    mockMacCommands({ strictFailure: true })
    fetchManifest.mockResolvedValueOnce(response())

    await expect(detect()).rejects.toMatchObject({ code: 'unverified' })
    expect(exec).not.toHaveBeenCalledWith(binary, ['--version'], expect.anything())
  })

  it('reports an installed but unverified release when offline without a matching checksum', async () => {
    await install()
    mockMacCommands({ strictFailure: true, archLine: true, checksum: '0'.repeat(64) })

    await expect(detect()).rejects.toMatchObject({ code: 'unverified' })
    expect(exec).not.toHaveBeenCalledWith(binary, ['--version'], expect.anything())
  })

  it.each([
    ['Team ID', signer.replace('Q6L2SF6YDW', 'NOTANTHRPC')],
    ['identifier', signer.replace('com.anthropic.claude-code', 'com.example.claude-code')],
  ])('rejects a binary with the wrong %s before running it', async (_field, display) => {
    await install()
    mockMacCommands({ display })

    await expect(detect()).rejects.toMatchObject({ code: 'missing' })
    expect(exec).not.toHaveBeenCalledWith(binary, ['--version'], expect.anything())
  })

  it('rejects a world-writable binary before reading its signature', async () => {
    await install()
    await chmod(binary, 0o777)
    mockMacCommands()

    await expect(detect()).rejects.toMatchObject({ code: 'missing' })
    expect(exec).not.toHaveBeenCalled()
  })

  it('ignores a PATH hijack even when the native launcher is redirected to it', async () => {
    const fake = join(home, 'untrusted/bin/claude')
    await install(fake)
    vi.stubEnv('PATH', dirname(fake))
    mockMacCommands({ target: fake })

    await expect(detect()).rejects.toMatchObject({ code: 'missing' })
    expect(exec).not.toHaveBeenCalled()
  })

  it('accepts the native binary from an npm global install', async () => {
    const target = join(
      home,
      '.npm-global/lib/node_modules/@anthropic-ai/claude-code/bin/claude.exe',
    )
    await install(target, join(home, '.npm-global/bin/claude'))
    mockMacCommands({ target, version: '2.1.259 (Claude Code)' })

    await expect(detect()).resolves.toBe(target)
  })

  it('resolves an official Homebrew cask symlink to its versioned binary', async () => {
    const target = '/opt/homebrew/Caskroom/claude-code@latest/2.1.332/claude'
    mockMacCommands({ target })

    await expect(
      resolveVerifiedClaudeExecutable({
        home,
        platform: 'darwin',
        resolvePath: async (path) => {
          if (path === '/opt/homebrew/bin/claude') return target
          return realpath(path)
        },
        canExecute: async () => true,
      }),
    ).resolves.toBe(target)
  })

  it('reports an old install as needing an update', async () => {
    await install()
    mockMacCommands({ version: '2.1.258 (Claude Code)' })

    await expect(detect()).rejects.toMatchObject({ code: 'too-old' })
  })
})
