import { execFile } from 'node:child_process'
import { constants } from 'node:fs'
import { access, open, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, win32 } from 'node:path'
import { promisify } from 'node:util'

import { verifyClaudeReleaseChecksum, type ClaudeMacPlatform } from './claude-release-manifest'

/**
 * Strict detection of an official Claude Code install, ported from the earlier
 * agent panel work. The shell uses it as the gate on a binary the app just
 * installed, before that binary is run: only known install locations (never
 * PATH), an owner-only file, and the platform's publisher check (Apple
 * Developer ID with Anthropic's team, Authenticode signer on Windows, ELF
 * under owner-only directories on Linux).
 */

const exec = promisify(execFile)

export type ClaudeExecutableErrorCode = 'missing' | 'too-old' | 'unverified'

export class ClaudeExecutableError extends Error {
  constructor(
    readonly code: ClaudeExecutableErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ClaudeExecutableError'
  }
}

/** The oldest release whose `auth login`, `auth logout` and `auth status --json` the card relies on. */
const MIN_CLAUDE_CODE_VERSION = [2, 1, 259] as const

export function requireClaudeVersion(output: string): void {
  const version = /^(\d+)\.(\d+)\.(\d+)\b/.exec(output.trim())
  const parts = version ? version.slice(1).map(Number) : [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    if (parts[i]! > MIN_CLAUDE_CODE_VERSION[i]!) return
    if (parts[i]! < MIN_CLAUDE_CODE_VERSION[i]!) {
      throw new ClaudeExecutableError(
        'too-old',
        `Update Claude Code to ${MIN_CLAUDE_CODE_VERSION.join('.')} or later.`,
      )
    }
  }
}

const CLAUDE_MAC_IDENTIFIER = 'com.anthropic.claude-code'
const CLAUDE_MAC_TEAM = 'Q6L2SF6YDW'
// Developer ID Application requirement from the native Anthropic Mach-O.
const CLAUDE_MAC_REQUIREMENT = [
  `identifier "${CLAUDE_MAC_IDENTIFIER}"`,
  'anchor apple generic',
  'certificate 1[field.1.2.840.113635.100.6.2.6] exists',
  'certificate leaf[field.1.2.840.113635.100.6.1.13] exists',
  `certificate leaf[subject.OU] = "${CLAUDE_MAC_TEAM}"`,
].join(' and ')

const CLAUDE_MAC_PLATFORMS: Partial<Record<string, ClaudeMacPlatform>> = {
  'Format=Mach-O thin (arm64)': 'darwin-arm64',
  'Format=Mach-O thin (x86_64)': 'darwin-x64',
}

async function verifyClaudeMacBinary(path: string, userData?: string): Promise<boolean> {
  const options = {
    env: { LC_ALL: 'C', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
    timeout: 30_000,
    killSignal: 'SIGKILL',
  } as const
  const { stderr } = await exec('/usr/bin/codesign', ['-dv', '--verbose=4', path], options)
  const fields = stderr.split(/\r?\n/)
  if (
    !fields.includes(`Identifier=${CLAUDE_MAC_IDENTIFIER}`) ||
    !fields.includes(`TeamIdentifier=${CLAUDE_MAC_TEAM}`)
  ) {
    return false
  }

  try {
    await exec(
      '/usr/bin/codesign',
      ['--verify', '--strict', '-R', `=${CLAUDE_MAC_REQUIREMENT}`, path],
      options,
    )
    return true
  } catch (error) {
    const failure = error as { code?: number; stderr?: string }
    // codesign may append per-architecture lines ("In architecture: arm64").
    const lines = (failure.stderr ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('In architecture:'))
    if (
      failure.code !== 1 ||
      lines.length !== 1 ||
      lines[0] !== `${path}: invalid signature (code or signature have been modified)`
    ) {
      return false
    }
  }

  // codesign displays embedded identity metadata even when verification fails.
  // The same diagnostic can indicate tampering, so require an exact published
  // checksum for this exception, including for the per-user install tree.
  const hash = await exec('/usr/bin/shasum', ['-a', '256', '--', path], options).catch(
    () => undefined,
  )
  const checksum = hash?.stdout.split(/\s+/, 1)[0] ?? ''
  // For a native install the canonical filename is the version. Use the
  // binary's architecture so detection also works with Electron under Rosetta.
  const version = basename(path)
  const format = fields.find((line) => line.startsWith('Format=')) ?? ''
  const platform = CLAUDE_MAC_PLATFORMS[format]
  const release = VERSIONED_BINARY.test(version) && platform ? { version, platform } : undefined
  if (!(await verifyClaudeReleaseChecksum(checksum, release, userData))) {
    throw new ClaudeExecutableError('unverified', 'This Claude Code release could not be verified.')
  }
  console.debug(
    'Claude Code: strict signing check failed for a checksum-verified Anthropic release',
  )
  return true
}

async function verifyClaudeBinary(
  path: string,
  platform: NodeJS.Platform,
  userData?: string,
): Promise<boolean> {
  const executable = await stat(path)
  if (!executable.isFile()) return false
  if (platform === 'win32') {
    const system = process.env.SystemRoot ?? 'C:\\Windows'
    const powershell = win32.join(system, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const { stdout } = await exec(
      powershell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "$s = Get-AuthenticodeSignature -LiteralPath $env:ONYOU_CLAUDE_BINARY; if ($s.Status -eq 'Valid') { $s.SignerCertificate.GetNameInfo('SimpleName', $false) }",
      ],
      {
        env: { ...process.env, ONYOU_CLAUDE_BINARY: path },
        timeout: 8_000,
        windowsHide: true,
      },
    )
    return /^Anthropic,? PBC$/i.test(stdout.trim())
  }

  const uid = process.getuid?.()
  if (
    uid === undefined ||
    (executable.uid !== uid && executable.uid !== 0) ||
    executable.mode & 0o022
  ) {
    return false
  }
  await access(path, constants.X_OK)
  if (platform === 'darwin') return verifyClaudeMacBinary(path, userData)
  if (platform !== 'linux') return false
  // On Linux the native payload has no platform signature verifier. Require
  // a native binary under directories owned by this user or root, with no
  // group/public write permission along the resolved path.
  for (let dir = dirname(path); dir !== dirname(dir); dir = dirname(dir)) {
    const parent = await stat(dir)
    if ((parent.uid !== uid && parent.uid !== 0) || parent.mode & 0o022) return false
  }
  const file = await open(path, 'r')
  try {
    const magic = Buffer.alloc(4)
    await file.read(magic, 0, magic.length, 0)
    return magic.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))
  } finally {
    await file.close()
  }
}

export interface ExecutableOptions {
  platform?: NodeJS.Platform
  home?: string
  userData?: string
  canExecute?(path: string): Promise<boolean>
  resolvePath?(path: string): Promise<string>
}

interface InstallCandidate {
  launcher: string
  matches(actual: string): boolean
}

const VERSIONED_BINARY = /^\d+\.\d+\.\d+(?:[-.][\w.-]+)?$/
const NPM_CLAUDE_BINARY = ['node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe']

function claudeInstallCandidates(home: string, platform: NodeJS.Platform): InstallCandidate[] {
  if (platform === 'win32') {
    return [
      win32.join(home, '.local', 'bin', 'claude.exe'),
      win32.join(home, 'AppData', 'Roaming', 'npm', ...NPM_CLAUDE_BINARY),
    ].map((launcher) => ({
      launcher,
      matches: (actual) => actual.toLowerCase() === launcher.toLowerCase(),
    }))
  }
  if (platform !== 'darwin' && platform !== 'linux') return []

  const versions = join(home, '.local', 'share', 'claude', 'versions')
  const candidates: InstallCandidate[] = [
    {
      launcher: join(home, '.local', 'bin', 'claude'),
      matches: (actual) => dirname(actual) === versions && VERSIONED_BINARY.test(basename(actual)),
    },
  ]
  const brewPrefixes =
    platform === 'darwin' ? ['/opt/homebrew', '/usr/local'] : ['/home/linuxbrew/.linuxbrew']
  for (const prefix of brewPrefixes) {
    const caskroom = join(prefix, 'Caskroom')
    candidates.push({
      launcher: join(prefix, 'bin', 'claude'),
      matches: (actual) => {
        const versionDir = dirname(actual)
        const caskDir = dirname(versionDir)
        return (
          basename(actual) === 'claude' &&
          VERSIONED_BINARY.test(basename(versionDir)) &&
          dirname(caskDir) === caskroom &&
          ['claude-code', 'claude-code@latest'].includes(basename(caskDir))
        )
      },
    })
  }
  const npmPrefixes = new Set([
    ...brewPrefixes,
    '/usr/local',
    '/usr',
    join(home, '.npm-global'),
    join(home, '.local'),
  ])
  for (const prefix of npmPrefixes) {
    candidates.push({
      launcher: join(prefix, 'bin', 'claude'),
      matches: (actual) => actual === join(prefix, 'lib', ...NPM_CLAUDE_BINARY),
    })
  }
  return candidates
}

export async function resolveVerifiedClaudeExecutable(
  options: ExecutableOptions = {},
): Promise<string> {
  const platform = options.platform ?? process.platform
  const home = options.home ?? homedir()
  if (home) {
    let outdated: ClaudeExecutableError | undefined
    let unverified: ClaudeExecutableError | undefined
    const verify =
      options.canExecute ?? ((path) => verifyClaudeBinary(path, platform, options.userData))
    // Resolve only known launchers and validate their canonical targets. PATH is
    // deliberately excluded, including when npm or Homebrew is installed.
    for (const { launcher, matches } of claudeInstallCandidates(home, platform)) {
      try {
        const actual = await (options.resolvePath ?? realpath)(launcher)
        if (!matches(actual) || !(await verify(actual))) continue
        const { stdout } = await exec(actual, ['--version'], {
          env: { DISABLE_AUTOUPDATER: '1', SystemRoot: process.env.SystemRoot },
          timeout: 10_000,
          killSignal: 'SIGKILL',
          maxBuffer: 16_384,
          windowsHide: true,
        })
        requireClaudeVersion(stdout)
        return actual
      } catch (error) {
        if (!(error instanceof ClaudeExecutableError)) continue
        if (error.code === 'too-old') outdated = error
        if (error.code === 'unverified') unverified = error
      }
    }
    if (outdated) throw outdated
    if (unverified) throw unverified
  }
  throw new ClaudeExecutableError('missing', 'Claude Code is not installed.')
}
