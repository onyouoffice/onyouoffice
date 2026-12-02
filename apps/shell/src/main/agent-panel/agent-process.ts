import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process'

/** How long a CLI gets to exit after SIGTERM before it is killed outright. */
export const STOP_GRACE_MS = 3_000

export interface AgentProcess {
  readonly child: ChildProcessWithoutNullStreams
  readonly pid: number | undefined
  /** true once the process has exited */
  readonly exited: boolean
  /** resolves when the process has exited (also when it already had) */
  readonly done: Promise<void>
  /**
   * End the process and everything it started (shell commands run by the
   * agent): stdin is closed, then the process group gets SIGTERM and, after
   * `graceMs`, SIGKILL. Resolves once the process has exited.
   */
  stop(graceMs?: number): Promise<void>
}

const live = new Set<AgentProcess>()

function signalTree(child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals): void {
  const pid = child.pid
  if (pid === undefined) return
  if (process.platform === 'win32') {
    // no process groups: taskkill walks the tree (/T); /F is the only reliable stop
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true })
    return
  }
  try {
    // negative pid: the whole group the child leads (spawned detached)
    process.kill(-pid, signal)
  } catch {
    try {
      child.kill(signal)
    } catch {
      /* already gone */
    }
  }
}

/**
 * Start an agent CLI. On POSIX it leads its own process group so a stop also
 * reaches the commands it runs. The group does not outlive the app quietly:
 * both CLIs exit when their stdin closes, and stopAllAgentProcesses runs on
 * quit.
 */
export function spawnAgentProcess(
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): AgentProcess {
  const child = spawn(command, args, {
    cwd: options.cwd,
    env: options.env,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    detached: process.platform !== 'win32',
  })
  let exited = false
  let markDone: () => void = () => undefined
  const done = new Promise<void>((resolve) => {
    markDone = resolve
  })
  const finish = () => {
    if (exited) return
    exited = true
    live.delete(handle)
    markDone()
  }
  child.once('exit', finish)
  // a failed spawn (ENOENT) emits 'error' and never 'exit'
  child.once('error', finish)
  // a child that exits before reading its input must not crash the host (EPIPE)
  child.stdin.on('error', () => undefined)

  const handle: AgentProcess = {
    child,
    get pid() {
      return child.pid
    },
    get exited() {
      return exited
    },
    done,
    async stop(graceMs = STOP_GRACE_MS) {
      if (exited) return
      try {
        child.stdin.end()
      } catch {
        /* already closed */
      }
      signalTree(child, 'SIGTERM')
      const timer = setTimeout(() => {
        if (!exited) signalTree(child, 'SIGKILL')
      }, graceMs)
      timer.unref?.()
      await done
      clearTimeout(timer)
      // the leader is gone; take any command it left running with it
      if (process.platform !== 'win32') signalTree(child, 'SIGKILL')
    },
  }
  live.add(handle)
  return handle
}

/** App quit and test cleanup: stop every agent CLI that is still running. */
export async function stopAllAgentProcesses(graceMs?: number): Promise<void> {
  await Promise.all([...live].map((proc) => proc.stop(graceMs)))
}

/**
 * Synchronous signal to every agent CLI and what it started, for app quit
 * (SIGTERM) and process exit (SIGKILL), where nothing can be awaited.
 */
export function signalAllAgentProcesses(signal: NodeJS.Signals): void {
  for (const proc of [...live]) {
    try {
      proc.child.stdin.end()
    } catch {
      /* already closed */
    }
    signalTree(proc.child, signal)
  }
}

export function liveAgentProcessCount(): number {
  return live.size
}
