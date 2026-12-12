/**
 * One `agy acp` process with its JSON-RPC client, plus the ACP handshake.
 * Shared by the status probe, sign-out and the chat runner.
 */
import { PRODUCT_COMMAND, PRODUCT_NAME } from '../../../i18n/src/product'
import {
  antigravityChildEnv,
  killProcessTree,
  spawnAgy,
  trackAgyProcess,
  type SpawnImpl,
} from './cli'
import { AcpRpcClient, type AcpChildLike, type AcpRpcClientOptions } from './rpc-client'

export const ACP_PROTOCOL_VERSION = 1

/** The client always identifies as itself; it never borrows another editor's name. */
export function antigravityInitializeParams(clientVersion = '1.0.0'): Record<string, unknown> {
  return {
    protocolVersion: ACP_PROTOCOL_VERSION,
    clientCapabilities: {},
    clientInfo: { name: PRODUCT_COMMAND, title: PRODUCT_NAME, version: clientVersion },
  }
}

export interface AgyProcessOptions extends Omit<AcpRpcClientOptions, 'killTree'> {
  cliPath: string
  args: string[]
  cwd: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  /** Test seam: returns a mock child instead of spawning. */
  spawnImpl?: SpawnImpl
  /** Test seam: process-group kill. */
  killGroup?: (pid: number, signal: NodeJS.Signals) => void
  /** A process-tree kill failed; defaults to a console warning. */
  onKillFailure?: (error: Error) => void
}

export interface AgyProcess {
  rpc: AcpRpcClient
  child: AcpChildLike & { pid?: number | undefined }
  /** Kill the whole process tree (idempotent). */
  killTree(): void
}

export function startAgyProcess(options: AgyProcessOptions): AgyProcess {
  const platform = options.platform ?? process.platform
  const env = antigravityChildEnv(options.env ?? process.env, options.cliPath, platform)
  const child = spawnAgy(options.cliPath, options.args, {
    cwd: options.cwd,
    env,
    platform,
    ...(options.spawnImpl ? { spawnImpl: options.spawnImpl } : {}),
  })
  let killed = false
  const killTree = (): void => {
    if (killed) return
    killed = true
    killProcessTree(child, {
      platform,
      ...(options.spawnImpl ? { spawnImpl: options.spawnImpl } : {}),
      ...(options.killGroup ? { killGroup: options.killGroup } : {}),
      onFailure:
        options.onKillFailure ?? ((error) => console.warn(`[antigravity] ${error.message}`)),
    })
  }
  const untrack = trackAgyProcess(child, killTree)
  const rpc = new AcpRpcClient(child, { ...options, killTree })
  return {
    rpc,
    child,
    killTree: () => {
      untrack()
      killTree()
    },
  }
}
