// Stand-in for the claude CLI in stream-json mode (shapes recorded from a real
// session, paths synthetic). Behaviour by the user message text:
//   "write"  -> asks can_use_tool for Write, then reports the decision as text
//   "hang"   -> asks can_use_tool and never finishes; ignores SIGTERM if
//               FAKE_IGNORE_TERM=1 (so the stop falls back to SIGKILL)
//   other    -> streams "echo: <text>" and ends the turn
import { createInterface } from 'node:readline'

const args = process.argv.slice(2)
if (args[0] === 'auth') {
  process.stdout.write(
    JSON.stringify({
      loggedIn: process.env.FAKE_SIGNED_OUT !== '1',
      authMethod: 'claude.ai',
      apiProvider: 'firstParty',
    }) + '\n',
  )
  process.exit(0)
}
if (process.env.FAKE_IGNORE_TERM === '1') process.on('SIGTERM', () => {})
if (process.env.FAKE_ARGS_FILE) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.FAKE_ARGS_FILE, JSON.stringify({ args, cwd: process.cwd() }))
}

const out = (message) => process.stdout.write(JSON.stringify(message) + '\n')
let seq = 0
let waiting = null
let interrupted = false
let initialized = false

function streamText(text) {
  const id = `msg_${++seq}`
  out({
    type: 'stream_event',
    parent_tool_use_id: null,
    event: { type: 'message_start', message: { id } },
  })
  for (const piece of [text.slice(0, 3), text.slice(3)]) {
    out({
      type: 'stream_event',
      parent_tool_use_id: null,
      event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } },
    })
  }
  out({
    type: 'assistant',
    parent_tool_use_id: null,
    message: { id, content: [{ type: 'text', text }] },
  })
}

function finish(subtype = 'success', result = 'ok') {
  out({ type: 'result', subtype, is_error: subtype !== 'success', result })
}

function askWrite() {
  const toolId = `toolu_${++seq}`
  const input = { file_path: `${process.cwd()}/notes.txt`, content: 'hi' }
  out({
    type: 'assistant',
    parent_tool_use_id: null,
    message: {
      id: `msg_${++seq}`,
      content: [{ type: 'tool_use', id: toolId, name: 'Write', input }],
    },
  })
  out({
    type: 'control_request',
    request_id: `req_${seq}`,
    request: { subtype: 'can_use_tool', tool_name: 'Write', input, tool_use_id: toolId },
  })
  return { requestId: `req_${seq}`, toolId }
}

const rl = createInterface({ input: process.stdin })
rl.on('line', (line) => {
  const message = JSON.parse(line)
  if (message.type === 'control_request') {
    if (message.request.subtype === 'initialize') {
      initialized = true
      out({
        type: 'control_response',
        response: {
          subtype: 'success',
          request_id: message.request_id,
          response: { commands: [] },
        },
      })
      return
    }
    if (message.request.subtype === 'interrupt') {
      interrupted = true
      out({
        type: 'control_response',
        response: { subtype: 'success', request_id: message.request_id, response: {} },
      })
      if (process.env.FAKE_IGNORE_INTERRUPT !== '1') finish('error_during_execution', 'interrupted')
    }
    return
  }
  if (message.type === 'control_response') {
    if (!waiting || message.response.request_id !== waiting.requestId) return
    const behavior = message.response.response.behavior
    const { toolId, hang } = waiting
    waiting = null
    if (hang || interrupted) return
    out({
      type: 'user',
      parent_tool_use_id: null,
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: toolId,
            is_error: behavior !== 'allow',
            content: behavior === 'allow' ? 'File created' : 'denied',
          },
        ],
      },
    })
    streamText(`decision: ${behavior}`)
    finish()
    return
  }
  if (message.type === 'user') {
    interrupted = false
    const text = message.message.content[0].text
    if (!initialized) {
      out({
        type: 'result',
        subtype: 'error_during_execution',
        is_error: true,
        result: 'no initialize before the first message',
      })
      return
    }
    if (text === 'spawn') {
      // a long-lived command of the agent's own, like a dev server started by a tool
      import('node:child_process').then(({ spawn }) => {
        const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
          stdio: 'ignore',
        })
        streamText(`child: ${child.pid}`)
        finish()
      })
      return
    }
    if (text === 'write' || text === 'hang') {
      waiting = { ...askWrite(), hang: text === 'hang' }
      return
    }
    streamText(`echo: ${text}`)
    finish()
  }
})
rl.on('close', () => process.exit(0))
out({ type: 'system', subtype: 'init', cwd: process.cwd() })
