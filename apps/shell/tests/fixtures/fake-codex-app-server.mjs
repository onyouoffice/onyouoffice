// Stand-in for `codex app-server --listen stdio://` (method and field names
// from the CLI's generated protocol types). Behaviour by the turn text:
//   "run"   -> asks item/commandExecution/requestApproval, reports the decision
//   "hang"  -> asks for approval and never finishes the turn unless interrupted
//   "spawn" -> starts a long-lived child process and reports its pid
//   other   -> streams "echo: <text>"
import { createInterface } from 'node:readline'

if (process.env.FAKE_IGNORE_TERM === '1') process.on('SIGTERM', () => {})
const out = (message) => process.stdout.write(JSON.stringify(message) + '\n')
let seq = 0
let serverId = 1000
let waiting = null
const threadId = 'thread-1'
let turnId = ''

function delta(text) {
  const itemId = `msg-${++seq}`
  out({
    method: 'item/started',
    params: { threadId, turnId, item: { type: 'agentMessage', id: itemId, text: '' } },
  })
  out({ method: 'item/agentMessage/delta', params: { threadId, turnId, itemId, delta: text } })
  out({
    method: 'item/completed',
    params: { threadId, turnId, item: { type: 'agentMessage', id: itemId, text } },
  })
}

function complete(status = 'completed') {
  out({
    method: 'turn/completed',
    params: { threadId, turn: { id: turnId, status, items: [], error: null } },
  })
}

const rl = createInterface({ input: process.stdin })
rl.on('line', (line) => {
  const message = JSON.parse(line)
  if (message.method === undefined && message.id !== undefined) {
    // answer to our server request
    if (!waiting || message.id !== waiting.id) return
    const { itemId, hang } = waiting
    waiting = null
    if (hang) return
    const decision = message.result?.decision ?? 'error'
    out({ method: 'serverRequest/resolved', params: { threadId, requestId: message.id } })
    out({
      method: 'item/completed',
      params: {
        threadId,
        turnId,
        item: {
          type: 'commandExecution',
          id: itemId,
          command: 'ls',
          status: decision === 'accept' ? 'completed' : 'declined',
          aggregatedOutput: decision === 'accept' ? 'notes.txt' : null,
        },
      },
    })
    delta(`decision: ${decision}`)
    complete()
    return
  }
  const { id, method, params } = message
  switch (method) {
    case 'initialize':
      return out({ id, result: { userAgent: 'fake' } })
    case 'initialized':
      return
    case 'account/read':
      return out({
        id,
        result: {
          account: process.env.FAKE_SIGNED_OUT === '1' ? null : { type: 'chatgpt' },
          requiresOpenaiAuth: true,
        },
      })
    case 'thread/start':
      if (process.env.FAKE_PARAMS_FILE) {
        import('node:fs').then(({ writeFileSync }) =>
          writeFileSync(
            process.env.FAKE_PARAMS_FILE,
            JSON.stringify({ params, cwd: process.cwd() }),
          ),
        )
      }
      return out({
        id,
        result: {
          thread: { id: threadId },
          approvalPolicy: process.env.FAKE_POLICY ?? params.approvalPolicy,
          sandbox: { type: process.env.FAKE_SANDBOX ?? 'workspaceWrite' },
        },
      })
    case 'turn/start': {
      turnId = `turn-${++seq}`
      out({ id, result: { turn: { id: turnId, status: 'inProgress', items: [] } } })
      out({ method: 'turn/started', params: { threadId, turn: { id: turnId } } })
      const text = params.input[0].text
      if (text === 'run' || text === 'hang') {
        const itemId = `cmd-${++seq}`
        out({
          method: 'item/started',
          params: {
            threadId,
            turnId,
            item: { type: 'commandExecution', id: itemId, command: 'ls', status: 'inProgress' },
          },
        })
        const requestId = serverId++
        waiting = { id: requestId, itemId, hang: text === 'hang' }
        out({
          id: requestId,
          method: 'item/commandExecution/requestApproval',
          params: {
            threadId,
            turnId,
            itemId,
            command: 'ls',
            cwd: process.cwd(),
            reason: 'list files',
          },
        })
        return
      }
      if (text === 'spawn') {
        // a long-lived command of the agent's own, like a dev server started by a tool
        import('node:child_process').then(({ spawn }) => {
          const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
            stdio: 'ignore',
          })
          delta(`child: ${child.pid}`)
          complete()
        })
        return
      }
      delta(`echo: ${text}`)
      return complete()
    }
    case 'turn/interrupt':
      out({ id, result: {} })
      if (process.env.FAKE_IGNORE_INTERRUPT !== '1') complete('interrupted')
      return
    default:
      return out({ id, error: { code: -32601, message: `unknown ${method}` } })
  }
})
rl.on('close', () => process.exit(0))
