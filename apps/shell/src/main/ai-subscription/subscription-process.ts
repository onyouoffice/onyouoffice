// Child processes for the subscription connection card: the official Claude
// Code installer and the CLIs' own status, sign-in and sign-out commands.
// Ported from the earlier agent panel work. Every process is spawned from a
// fixed argument list, never through a shell built from a string with values
// in it; the one shell use is the vendor's fixed installer line below.
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface ProcessResult {
  code: number | null
  output: string
}

export interface ProcessOptions {
  /** the provider's own child environment (claudePlanChildEnv / codexChildEnv) */
  env: NodeJS.ProcessEnv
  /** keep only stdout (status JSON); stderr is drained and dropped */
  stdoutOnly?: boolean
  /** called with the last 64 KiB of output whenever more arrives */
  onOutput?: (tail: string) => void
}

/**
 * Run one command to completion. Output is kept to a bounded tail and stays in
 * the main process; callers parse it and never forward or log it. Aborting
 * kills the whole process group (the CLI's own login may start helpers).
 */
export function runSubscriptionProcess(
  executable: string,
  args: string[],
  signal: AbortSignal,
  options: ProcessOptions,
): Promise<ProcessResult> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const windows = process.platform === 'win32'
    const child = spawn(executable, args, {
      cwd: tmpdir(),
      env: options.env,
      detached: !windows,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    const receive = (chunk: string) => {
      output = (output + chunk).slice(-65_536)
      options.onOutput?.(output)
    }
    child.stdout.setEncoding('utf8').on('data', receive)
    if (options.stdoutOnly) child.stderr.resume()
    else child.stderr.setEncoding('utf8').on('data', receive)
    const stop = () => {
      if (!child.pid) return
      if (windows) {
        const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe')
        const killer = spawn(taskkill, ['/pid', String(child.pid), '/t', '/f'], {
          windowsHide: true,
          stdio: 'ignore',
        })
        killer.once('error', () => child.kill())
      } else {
        try {
          process.kill(-child.pid, 'SIGKILL')
        } catch {
          child.kill()
        }
      }
    }
    signal.addEventListener('abort', stop, { once: true })
    if (signal.aborted) stop()
    child.once('error', (error) => {
      signal.removeEventListener('abort', stop)
      reject(error)
    })
    child.once('close', (code) => {
      signal.removeEventListener('abort', stop)
      if (signal.aborted) reject(signal.reason)
      else resolve({ code, output })
    })
  })
}

/**
 * Anthropic's official native installer (https://code.claude.com/docs/en/setup).
 * The command line is a constant: no value from settings, the renderer or the
 * environment is placed in it. The installer downloads the release from
 * downloads.claude.ai and checks its SHA-256 against the release manifest;
 * the shell then checks the installed binary again (claude-executable.ts).
 */
export function claudeInstallerCommand(platform: NodeJS.Platform = process.platform): {
  executable: string
  args: string[]
} {
  if (platform === 'win32') {
    return {
      executable: join(
        process.env.SystemRoot ?? 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      ),
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'irm https://claude.ai/install.ps1 | iex',
      ],
    }
  }
  return {
    executable: '/bin/bash',
    args: ['-o', 'pipefail', '-c', '/usr/bin/curl -fsSL https://claude.ai/install.sh | /bin/bash'],
  }
}

/**
 * The installer's environment: the Claude provider's scrubbed environment with
 * PATH reset to the system directories, and the shell start-up hooks removed,
 * so nothing from the user's profile runs inside the installer.
 */
export function claudeInstallerEnvironment(
  base: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  const env = { ...base }
  for (const name of Object.keys(env)) {
    if (/^(PATH|BASH_ENV|ENV|PSModulePath)$/i.test(name)) delete env[name]
  }
  const system = process.env.SystemRoot ?? 'C:\\Windows'
  env.PATH =
    platform === 'win32'
      ? [join(system, 'System32'), system].join(';')
      : '/usr/bin:/bin:/usr/sbin:/sbin'
  return env
}
