// Child processes for the subscription connection card: the CLI's own status
// and sign-out commands. Ported from the earlier agent panel work. Every
// process is spawned from a fixed argument list, never through a shell.
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface ProcessResult {
  code: number | null
  output: string
}

export interface ProcessOptions {
  /** the provider's own child environment (codexChildEnv) */
  env: NodeJS.ProcessEnv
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
    child.stderr.setEncoding('utf8').on('data', receive)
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
