import { EventEmitter } from 'node:events'
import { chmod, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface RpcFrame {
  jsonrpc?: string
  id?: number | string
  method?: string
  params?: any
  result?: any
  error?: any
}

/** In-memory stand-in for an `agy acp` child process. */
export class FakeAgy extends EventEmitter {
  readonly stdout = new EventEmitter()
  readonly stderr = new EventEmitter()
  readonly received: RpcFrame[] = []
  readonly pid = 4242
  killed = false
  stdinEnded = false
  /** Called for every frame the client writes. */
  onFrame: (frame: RpcFrame, agy: FakeAgy) => void = () => undefined
  readonly stdin = Object.assign(new EventEmitter(), {
    write: (chunk: string) => {
      for (const line of chunk.split('\n')) {
        if (!line) continue
        const frame = JSON.parse(line) as RpcFrame
        this.received.push(frame)
        queueMicrotask(() => this.onFrame(frame, this))
      }
      return true
    },
    end: () => {
      this.stdinEnded = true
    },
  })

  constructor(
    readonly cliPath = '',
    readonly args: string[] = [],
    readonly options: any = {},
  ) {
    super()
  }

  send(frame: RpcFrame): void {
    this.stdout.emit('data', Buffer.from(`${JSON.stringify({ jsonrpc: '2.0', ...frame })}\n`))
  }

  reply(frame: RpcFrame, result: unknown): void {
    this.send({ id: frame.id!, result })
  }

  replyError(frame: RpcFrame, code: number, message: string): void {
    this.send({ id: frame.id!, error: { code, message } })
  }

  kill(): boolean {
    this.killed = true
    queueMicrotask(() => {
      this.emit('exit', null, 'SIGKILL')
      this.emit('close', null, 'SIGKILL')
    })
    return true
  }
}

/** spawnImpl that hands out FakeAgy instances configured by `setup`. */
export function fakeSpawn(setup: (agy: FakeAgy) => void): {
  spawnImpl: any
  children: FakeAgy[]
} {
  const children: FakeAgy[] = []
  const spawnImpl = (cliPath: string, args: string[], options: unknown) => {
    const agy = new FakeAgy(cliPath, args, options)
    children.push(agy)
    setup(agy)
    return agy
  }
  return { spawnImpl, children }
}

/** A real executable file so CLI resolution succeeds. */
export async function fakeAgyBinary(): Promise<{ dir: string; path: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'agy-test-bin-'))
  const path = join(dir, process.platform === 'win32' ? 'agy.exe' : 'agy')
  await writeFile(path, '#!/bin/sh\nexit 0\n')
  await chmod(path, 0o755)
  return { dir, path }
}

export const readVersionOk = async () => 'agy 1.5.28\n'

export const SESSION_RESULT = {
  sessionId: 'sess-1',
  _meta: { antigravity: { tier: { id: 'g1-sample-tier' } } },
  configOptions: [
    {
      id: 'model',
      currentValue: 'model-alpha',
      options: [
        { value: 'model-alpha', name: 'Model Alpha' },
        { value: 'model-beta', name: 'Model Beta' },
      ],
    },
    {
      id: 'thought_level',
      currentValue: 'medium',
      options: [
        { value: 'low', name: 'Low' },
        { value: 'medium', name: 'Medium' },
        { value: 'high', name: 'High' },
      ],
    },
  ],
}
