#!/usr/bin/env node
/**
 * FAKE Onyou AI relay for local demos. Not the real service: no accounts
 * leave this computer, no payment is taken, no model provider is called
 * (unless you point it at a local Ollama). See README.md next to this file.
 *
 * Implements the subset of the relay API the desktop app uses:
 *   device sign-in (email link + 6-digit code, approved automatically after
 *   2 s), balance, processors, models/tiers, streamed chat with usage,
 *   transcription, billing (products, checkout on a local page, orders,
 *   subscription, portal), sign-out and account deletion.
 *
 * Demo controls (loopback only):
 *   POST /fake/balance?credits=0.5      set every account's balance
 *   POST /fake/shortfall?after=1        let N more document-editor requests through, then 402
 *   POST /fake/outage?on=1              answer every app route with 503 (on=0 ends it)
 *   POST /fake/processors?name=X        change the service requests go to (asks for consent again)
 *   POST /fake/billing?open=0           stop selling credits, as before the paid launch
 *   POST /fake/reset                    clear the shortfall and restore 20 credits
 *   GET  /fake                          state as JSON
 *
 * Node 20+, no dependencies. Listens on 127.0.0.1 only.
 */
import { createServer } from 'node:http'
import { randomBytes, randomInt, randomUUID } from 'node:crypto'

const args = new Map()
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i]
  if (arg.startsWith('--')) {
    const [key, inline] = arg.slice(2).split('=')
    args.set(key, inline ?? process.argv[++i])
  }
}
const PORT = Number(args.get('port') ?? process.env.ONYOU_FAKE_RELAY_PORT ?? 8790)
const HOST = '127.0.0.1'
const ORIGIN = `http://${HOST}:${PORT}`
const UNITS = 10_000
const START_CREDITS = Number(args.get('balance') ?? process.env.ONYOU_FAKE_BALANCE ?? 20)
const SIGN_IN_DELAY_MS = 2_000
/** optional: forward chat to a local Ollama model (OpenAI-compatible endpoint) */
const OLLAMA_MODEL = args.get('ollama') ?? process.env.ONYOU_FAKE_OLLAMA_MODEL ?? ''
const OLLAMA_URL = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434'

/** tiers as /v1/models reports them; typical_edit_credits drives the app's estimates */
const TIERS = [
  { id: 'auto', models: ['fake-fast', 'fake-balanced'], typical_edit_credits: 1.4 },
  { id: 'fast', models: ['fake-fast'], typical_edit_credits: 0.5 },
  { id: 'balanced', models: ['fake-balanced'], typical_edit_credits: 1.4 },
  { id: 'best', models: ['fake-best'], typical_edit_credits: 4 },
]
const PRODUCTS = [
  { sku: 'topup_s', display_price: '$10', credit_units: 600 * UNITS },
  { sku: 'topup_l', display_price: '$25', credit_units: 1600 * UNITS },
  { sku: 'monthly', display_price: '$10', credit_units: 700 * UNITS },
  { sku: 'annual', display_price: '$108', credit_units: 700 * UNITS },
]

// ---------- in-memory state ----------
/** @type {Map<string, {id: string, email: string, balance: number, free: number, freeExpiresAt: number, subscription: null | {plan: string, next: number}}>} */
const accounts = new Map()
const accountByEmail = new Map()
/** token -> account id */
const sessions = new Map()
/** device code -> challenge */
const devices = new Map()
/** checkout ref -> order */
const orders = new Map()
/** transcription idempotency key -> answer */
const transcripts = new Map()
/**
 * null: no shortfall; n: n more document-editor requests pass, then every one
 * is refused (402). The Home chat's own requests (they offer ask_document_ai)
 * always pass, so its reply can say which document did not start.
 */
let passBeforeShortfall = args.has('shortfall-after') ? Number(args.get('shortfall-after')) : null

let outage = false
let processorName = ''
let billingOpen = true

const now = () => Date.now()
const token = () => randomBytes(32).toString('hex')
const log = (...parts) => console.log('[fake relay]', ...parts)

function accountFor(email) {
  let id = accountByEmail.get(email)
  if (!id) {
    id = randomUUID()
    const grant = Math.round(START_CREDITS * UNITS)
    accounts.set(id, {
      id,
      email,
      balance: grant,
      free: grant,
      freeExpiresAt: Math.floor(now() / 1000) + 90 * 86400,
      subscription: null,
    })
    accountByEmail.set(email, id)
    log(`new account for ${email}: ${START_CREDITS} free credits`)
  }
  return accounts.get(id)
}

function charge(account, units) {
  const taken = Math.max(0, Math.min(account.balance, Math.round(units)))
  account.balance -= taken
  account.free = Math.max(0, Math.min(account.free - taken, account.balance))
  return taken
}

// ---------- http helpers ----------
function send(res, status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  res.writeHead(status, {
    'content-type': typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/json',
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(text)
}
const error = (res, status, code, message, headers) =>
  send(res, status, { error: { code, message } }, headers)

async function readBody(req, limit = 8 * 1024 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new Error('too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function readJson(req) {
  const raw = (await readBody(req)).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function signedIn(req, res) {
  const auth = req.headers.authorization ?? ''
  const account = accounts.get(sessions.get(auth.replace(/^Bearer /, '')) ?? '')
  if (!account) error(res, 401, 'invalid_token', 'A valid bearer token is required.')
  return account
}

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:520px;margin:48px auto;padding:0 16px;color:#222;background:#fafafa}
.fake{display:inline-block;background:#c2410c;color:#fff;font-weight:600;padding:2px 8px;border-radius:4px;letter-spacing:.04em}
button{font:inherit;padding:8px 16px;border-radius:6px;border:1px solid #999;background:#fff;cursor:pointer;margin-right:8px}
button.primary{background:#c2410c;border-color:#c2410c;color:#fff}</style></head>
<body><p><span class="fake">FAKE RELAY · NO REAL PAYMENT</span></p>${body}</body></html>`
}

// ---------- chat ----------
const estimateTokens = (value) => Math.ceil(JSON.stringify(value ?? '').length / 4)

/**
 * Whether the request asks to change a document (a simple keyword check in
 * English and Korean); anything else is answered as plain text, so "give me
 * three tips" does not turn into a fake document hand-off.
 */
const EDIT_WORDS_EN =
  /\b(?:create|edit|write|rewrite|update|change|fix|revise|add|insert|draft)(?:s|d|ed|ing)?\b/i
const EDIT_WORDS_KO = /만들어|고쳐|바꿔|써\s?줘|써\s?주세요|수정|작성|편집|추가해|넣어/
function wantsDocumentWork(userText) {
  return EDIT_WORDS_EN.test(userText) || EDIT_WORDS_KO.test(userText)
}

/** a scripted answer: for a document request, list documents, hand each one the request, then report */
function cannedTurn(body) {
  const messages = Array.isArray(body.messages) ? body.messages : []
  const tools = new Set((body.tools ?? []).map((tool) => tool?.function?.name))
  let lastUser = -1
  messages.forEach((m, i) => {
    if (m?.role === 'user') lastUser = i
  })
  // the request only: editors append their own context after a blank line
  const userText = String(contentText(messages[lastUser]?.content) ?? '')
    .split(/\n\s*\n|\n\[/)[0]
    .trim()
  const since = messages.slice(lastUser + 1)
  const calledNames = new Map()
  for (const m of since)
    for (const call of m?.tool_calls ?? []) calledNames.set(call.id, call.function?.name)
  const results = since.filter((m) => m?.role === 'tool')
  const lastResult = results.at(-1)
  const lastName = lastResult ? calledNames.get(lastResult.tool_call_id) : undefined

  if (tools.has('list_open_documents') && tools.has('ask_document_ai')) {
    if (!lastName) {
      if (!wantsDocumentWork(userText)) return { text: generic(userText) }
      return { tool: { name: 'list_open_documents', arguments: {} } }
    }
    if (lastName === 'list_open_documents') {
      const docs = [
        ...String(contentText(lastResult.content)).matchAll(
          /"([^"]*)" \([^,]+, id ([^)]+)\): its AI can edit it/g,
        ),
      ].map((match) => ({ title: match[1], id: match[2] }))
      // a request that names documents (a stopped card's retry) goes to those only
      const named = docs.filter((doc) => doc.title && userText.includes(doc.title))
      const ids = (named.length ? named : docs).map((doc) => doc.id).slice(0, 3)
      if (ids.length) {
        return {
          tool: {
            name: 'ask_document_ai',
            arguments: {
              tasks: ids.map((id) => ({ document: id, instruction: userText || 'Tidy this up.' })),
            },
          },
        }
      }
      return { text: generic(userText) }
    }
    if (lastName === 'ask_document_ai') {
      const report = String(contentText(lastResult.content)).slice(0, 600)
      return {
        text: `(Fake relay) I handed your request to each open document.\n\n${report}`,
      }
    }
  }
  return { text: generic(userText) }
}

function generic(userText) {
  return (
    `(Fake relay) This is a canned answer from the local demo relay, not a real model.\n\n` +
    `You asked: “${userText.slice(0, 200)}”. A real Onyou model would answer here.`
  )
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) return content.map((part) => part?.text ?? '').join('')
  return ''
}

function chunk(id, model, delta, finish = null) {
  return `data: ${JSON.stringify({
    id,
    object: 'chat.completion.chunk',
    created: Math.floor(now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  })}\n\n`
}

/** charge for one request: about the tier's typical edit for an answer, less for a tool step */
function priceFor(tier, promptTokens, completionTokens, toolStep) {
  const typical = tier.typical_edit_credits * UNITS
  const share = toolStep ? 0.15 : 0.6 + Math.min(0.8, completionTokens / 800)
  return Math.max(100, Math.round(typical * share + promptTokens * 0.02))
}

async function chat(req, res) {
  const account = signedIn(req, res)
  if (!account) return
  const body = await readJson(req)
  const tierId = TIERS.some((t) => t.id === body.model)
    ? body.model
    : (TIERS.find((t) => t.id !== 'auto' && t.models.includes(body.model))?.id ?? 'auto')
  const tier = TIERS.find((t) => t.id === tierId)
  const conductor = (body.tools ?? []).some((tool) => tool?.function?.name === 'ask_document_ai')
  if (passBeforeShortfall !== null && !conductor) {
    if (passBeforeShortfall <= 0) {
      log('chat refused (shortfall mode): 402')
      return error(res, 402, 'insufficient_credits', 'Not enough credits for this request.')
    }
    passBeforeShortfall -= 1
  }
  // the real relay holds the request's cap first; the fake asks for a tenth of a typical edit
  if (account.balance < tier.typical_edit_credits * UNITS * 0.1) {
    return error(res, 402, 'insufficient_credits', 'Not enough credits for this request.')
  }
  const promptTokens = estimateTokens(body.messages) + estimateTokens(body.tools)
  const id = 'chatcmpl-fake-' + randomUUID()
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store',
    connection: 'keep-alive',
  })
  let completionTokens
  let toolStep = false
  if (OLLAMA_MODEL) {
    const result = await forwardToOllama(body, res, id).catch((e) => {
      res.write(chunk(id, 'ollama', { content: `(Fake relay) Ollama failed: ${e.message}` }))
      res.write(chunk(id, 'ollama', {}, 'stop'))
      return { completionTokens: 10, toolStep: false }
    })
    completionTokens = result.completionTokens
    toolStep = result.toolStep
  } else {
    const turn = cannedTurn(body)
    const model = tier.models.at(-1)
    if (turn.tool) {
      toolStep = true
      res.write(
        chunk(id, model, {
          role: 'assistant',
          tool_calls: [
            {
              index: 0,
              id: 'call_' + randomBytes(6).toString('hex'),
              type: 'function',
              function: { name: turn.tool.name, arguments: JSON.stringify(turn.tool.arguments) },
            },
          ],
        }),
      )
      completionTokens = 40
      res.write(chunk(id, model, {}, 'tool_calls'))
    } else {
      const words = turn.text.split(/(\s+)/)
      for (let i = 0; i < words.length; i += 6) {
        res.write(chunk(id, model, { content: words.slice(i, i + 6).join('') }))
        await new Promise((resolve) => setTimeout(resolve, 30))
      }
      completionTokens = estimateTokens(turn.text)
      res.write(chunk(id, model, {}, 'stop'))
    }
  }
  const charged = charge(account, priceFor(tier, promptTokens, completionTokens, toolStep))
  res.write(
    `data: ${JSON.stringify({
      id,
      object: 'chat.completion.chunk',
      choices: [],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        charged_units: charged,
      },
    })}\n\n`,
  )
  res.end('data: [DONE]\n\n')
  log(
    `chat (${tierId}${toolStep ? ', tool step' : ''}): charged ${(charged / UNITS).toFixed(2)},` +
      ` ${(account.balance / UNITS).toFixed(2)} left`,
  )
}

/** streams a local Ollama answer through, dropping its own usage chunk */
async function forwardToOllama(body, res, id) {
  const response = await fetch(OLLAMA_URL + '/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, model: OLLAMA_MODEL, stream: true, stream_options: undefined }),
  })
  if (!response.ok || !response.body) throw new Error('HTTP ' + response.status)
  let completionTokens = 0
  let toolStep = false
  let buffer = ''
  const decoder = new TextDecoder()
  for await (const part of response.body) {
    buffer += decoder.decode(part, { stream: true })
    let end
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const event = buffer.slice(0, end)
      buffer = buffer.slice(end + 2)
      const data = event.replace(/^data: ?/, '').trim()
      if (!data || data === '[DONE]') continue
      let json
      try {
        json = JSON.parse(data)
      } catch {
        continue
      }
      if (json.usage) completionTokens = json.usage.completion_tokens ?? completionTokens
      const choice = json.choices?.[0]
      if (!choice) continue
      if (choice.delta?.tool_calls) toolStep = true
      if (choice.delta?.content) completionTokens += 1
      res.write(`data: ${JSON.stringify({ ...json, id, usage: undefined })}\n\n`)
    }
  }
  return { completionTokens, toolStep }
}

// ---------- routes ----------
const APP_ROUTES = /^\/(auth|v1|billing)\//

async function route(req, res) {
  const url = new URL(req.url, ORIGIN)
  const path = url.pathname
  const key = req.method + ' ' + path
  // like the real relay, app routes serve only the desktop app
  if (
    APP_ROUTES.test(path) &&
    path !== '/v1/meta/processors' &&
    (!/^onyou-office\//.test(req.headers['x-onyou-client'] ?? '') ||
      !req.headers['x-onyou-install'])
  ) {
    return error(res, 400, 'unsupported_client', 'This relay serves only the Onyou Office app.')
  }

  if (outage && APP_ROUTES.test(path)) {
    return error(res, 503, 'service_unavailable', 'This feature is unavailable.')
  }

  switch (key) {
    case 'GET /health':
      return send(res, 200, { status: 'ok', fake: true })

    case 'POST /auth/device': {
      const body = await readJson(req)
      if (body.method === 'google') {
        return error(res, 503, 'google_unavailable', 'The fake relay signs in by email only.')
      }
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return error(res, 400, 'bad_request', 'Enter a valid email address.')
      }
      const device = token()
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
      devices.set(device, { email, createdAt: now(), claimed: false })
      log(`sign-in for ${email}: the app shows ${code}; approved automatically in 2 s`)
      return send(
        res,
        202,
        {
          device_code: device,
          user_code: code,
          expires_in: 600,
          interval: 1,
          dev_link: `${ORIGIN}/auth/confirm#fake`,
        },
        {},
      )
    }
    case 'POST /v1/auth/apple':
      return error(res, 503, 'apple_unavailable', 'The fake relay signs in by email only.')

    case 'POST /auth/token': {
      const body = await readJson(req)
      const challenge = devices.get(body.device_code)
      if (!challenge || challenge.claimed || now() - challenge.createdAt > 600_000) {
        return error(res, 400, 'bad_request', 'Device code expired or already used.')
      }
      if (now() - challenge.createdAt < SIGN_IN_DELAY_MS) {
        return error(res, 428, 'authorization_pending', 'Browser confirmation is pending.', {
          'retry-after': '1',
        })
      }
      challenge.claimed = true
      const account = accountFor(challenge.email)
      const access = token()
      sessions.set(access, account.id)
      log(`signed in ${challenge.email}`)
      return send(res, 200, {
        access_token: access,
        token_type: 'Bearer',
        expires_in: 30 * 86400,
        tenant: 'onyou',
        account_id: account.id,
      })
    }
    case 'POST /auth/logout': {
      sessions.delete((req.headers.authorization ?? '').replace(/^Bearer /, ''))
      return send(res, 200, { signed_out: true })
    }
    case 'DELETE /v1/account': {
      const account = signedIn(req, res)
      if (!account) return
      accounts.delete(account.id)
      accountByEmail.delete(account.email)
      for (const [access, id] of sessions) if (id === account.id) sessions.delete(access)
      log(`deleted the account of ${account.email}`)
      return send(res, 200, { deleted: true })
    }
    case 'GET /v1/balance': {
      const account = signedIn(req, res)
      if (!account) return
      return send(res, 200, {
        tenant: 'onyou',
        account_id: account.id,
        balance_units: account.balance,
        free_credit_units: account.free > 0 ? account.free : null,
        free_credit_expires_at: account.free > 0 ? account.freeExpiresAt : null,
        units_per_credit: UNITS,
      })
    }
    case 'GET /v1/meta/processors':
      return send(res, 200, {
        processors: [
          {
            name:
              processorName ||
              (OLLAMA_MODEL ? 'Local Ollama (fake relay)' : 'Fake relay (canned answers)'),
            region: 'This computer',
            purposes: ['chat', 'relay'],
          },
        ],
      })
    case 'GET /v1/models': {
      if (!signedIn(req, res)) return
      return send(res, 200, {
        object: 'list',
        data: TIERS.flatMap((t) => t.models.map((id) => ({ id, object: 'model', tier: t.id }))),
        tiers: TIERS,
      })
    }
    case 'POST /v1/chat/completions':
      return chat(req, res)

    case 'POST /v1/audio/transcriptions': {
      const account = signedIn(req, res)
      if (!account) return
      const idempotency = String(req.headers['idempotency-key'] ?? '')
      const raw = await readBody(req)
      if (raw.length === 0) {
        const kept = transcripts.get(idempotency)
        return kept ? send(res, 200, kept) : error(res, 404, 'not_found', 'No such recording.')
      }
      // the multipart body is mostly the 16 kHz mono PCM16 WAV
      const seconds = Math.max(1, (raw.length - 400) / 32_000)
      const charged = charge(account, Math.round((seconds / 60) * 0.9 * UNITS))
      const answer = {
        model: 'onyou-transcribe-1',
        text: '(Fake transcription) This is sample dictated text from the local demo relay.',
        usage: { charged_units: charged, seconds: Math.round(seconds) },
      }
      transcripts.set(idempotency, answer)
      log(`transcribed ${seconds.toFixed(1)} s: charged ${(charged / UNITS).toFixed(2)}`)
      return send(res, 200, answer)
    }

    case 'GET /billing/products':
      if (!signedIn(req, res)) return
      return send(
        res,
        200,
        billingOpen
          ? { available: true, currency: 'USD', items: PRODUCTS }
          : { available: false, currency: 'USD', items: [] },
      )
    case 'POST /billing/intents': {
      const account = signedIn(req, res)
      if (!account) return
      const body = await readJson(req)
      const product = PRODUCTS.find((p) => p.sku === body.sku)
      if (!product) return error(res, 400, 'bad_request', 'Unknown product.')
      const ref = token()
      orders.set(ref, { ref, accountId: account.id, sku: product.sku, status: 'pending' })
      log(`checkout started: ${product.sku}`)
      return send(res, 200, {
        checkout_ref: ref,
        checkout_url: `${ORIGIN}/fake/checkout/${ref}`,
        expires_at: Math.floor(now() / 1000) + 3600,
      })
    }
    case 'GET /billing/subscription': {
      const account = signedIn(req, res)
      if (!account) return
      const sub = account.subscription
      return send(
        res,
        200,
        sub
          ? {
              status: 'active',
              plan: sub.plan,
              next_billed_at: new Date(sub.next).toISOString(),
            }
          : { status: 'none' },
      )
    }
    case 'GET /billing/portal': {
      const account = signedIn(req, res)
      if (!account) return
      if (!account.subscription) {
        return error(res, 404, 'no_subscription', 'There is no subscription to manage.')
      }
      return send(res, 200, { portal_url: `${ORIGIN}/fake/portal` })
    }

    case 'GET /fake':
      return send(res, 200, {
        fake: true,
        accounts: [...accounts.values()].map((a) => ({
          email: a.email,
          credits: a.balance / UNITS,
          subscription: a.subscription?.plan ?? null,
        })),
        shortfallAfter: passBeforeShortfall,
        ollama: OLLAMA_MODEL || null,
      })
    case 'POST /fake/balance': {
      const credits = Number(url.searchParams.get('credits'))
      if (!Number.isFinite(credits) || credits < 0) {
        return error(res, 400, 'bad_request', 'credits=<n>')
      }
      for (const account of accounts.values()) {
        account.balance = Math.round(credits * UNITS)
        account.free = Math.min(account.free, account.balance)
      }
      log(`balance set to ${credits} credits`)
      return send(res, 200, { credits })
    }
    case 'POST /fake/shortfall': {
      const after = url.searchParams.get('after')
      passBeforeShortfall = after === null || after === 'off' ? null : Math.max(0, Number(after))
      log(
        passBeforeShortfall === null
          ? 'shortfall off'
          : `shortfall: ${passBeforeShortfall} more document request(s), then 402`,
      )
      return send(res, 200, { shortfallAfter: passBeforeShortfall })
    }
    case 'POST /fake/outage':
      outage = url.searchParams.get('on') !== '0'
      return send(res, 200, { outage })
    case 'POST /fake/processors':
      processorName = url.searchParams.get('name') ?? ''
      return send(res, 200, { processorName })
    case 'POST /fake/billing':
      billingOpen = url.searchParams.get('open') !== '0'
      return send(res, 200, { billingOpen })
    case 'POST /fake/reset':
      passBeforeShortfall = null
      outage = false
      processorName = ''
      billingOpen = true
      for (const account of accounts.values()) account.balance = Math.round(START_CREDITS * UNITS)
      log('reset')
      return send(res, 200, { reset: true })
    case 'GET /fake/portal':
      return send(
        res,
        200,
        page(
          'Fake customer portal',
          '<h1>Fake customer portal</h1><p>The real app opens the payment provider’s page here.</p>',
        ),
      )
  }

  const checkout = path.match(/^\/fake\/checkout\/([a-f0-9]{64})(\/(pay|cancel))?$/)
  if (checkout) {
    const order = orders.get(checkout[1])
    if (!order) return send(res, 404, page('Not found', '<h1>No such checkout</h1>'))
    const product = PRODUCTS.find((p) => p.sku === order.sku)
    if (req.method === 'POST' && checkout[3]) {
      if (order.status === 'pending' && checkout[3] === 'pay') {
        const account = accounts.get(order.accountId)
        if (account) {
          account.balance += product.credit_units
          if (order.sku === 'monthly' || order.sku === 'annual') {
            account.subscription = {
              plan: order.sku,
              next: now() + (order.sku === 'monthly' ? 30 : 365) * 86400_000,
            }
          }
        }
        order.status = 'credited'
        log(`checkout paid (fake): +${product.credit_units / UNITS} credits`)
      } else if (order.status === 'pending') order.status = 'failed'
      return send(
        res,
        200,
        page(
          'Done',
          order.status === 'credited'
            ? '<h1>Credits added</h1><p>Return to Onyou Office. Nothing was charged: this is the fake relay.</p>'
            : '<h1>Checkout canceled</h1><p>Return to Onyou Office.</p>',
        ),
      )
    }
    return send(
      res,
      200,
      page(
        'Fake checkout',
        `<h1>Fake checkout</h1><p>${product.sku}: ${product.display_price} for ${
          product.credit_units / UNITS
        } credits.</p><p>No card is asked for and nothing is charged.</p>
<form method="post" action="/fake/checkout/${order.ref}/pay" style="display:inline"><button class="primary">Pay (fake)</button></form>
<form method="post" action="/fake/checkout/${order.ref}/cancel" style="display:inline"><button>Cancel</button></form>`,
      ),
    )
  }

  const order = path.match(/^\/billing\/orders\/([^/]+)(\/cancel)?$/)
  if (order && req.method === (order[2] ? 'POST' : 'GET')) {
    const account = signedIn(req, res)
    if (!account) return
    const entry = orders.get(order[1])
    if (!entry || entry.accountId !== account.id) return error(res, 404, 'not_found', 'No order.')
    if (order[2] && entry.status === 'pending') {
      entry.status = 'canceled'
      return send(res, 200, { status: 'pending' })
    }
    const product = PRODUCTS.find((p) => p.sku === entry.sku)
    return send(res, 200, {
      status: entry.status === 'canceled' ? 'failed' : entry.status,
      ...(entry.status === 'credited' && { credited_units: product.credit_units }),
    })
  }
  return error(res, 404, 'not_found', 'Not found.')
}

createServer((req, res) => {
  route(req, res).catch((e) => {
    console.error('[fake relay]', e)
    if (!res.headersSent) error(res, 500, 'internal_error', 'The fake relay failed.')
    else res.end()
  })
}).listen(PORT, HOST, () => {
  log(`FAKE Onyou AI relay on ${ORIGIN} (not the real service)`)
  log(
    OLLAMA_MODEL
      ? `chat: forwarded to Ollama model ${OLLAMA_MODEL} at ${OLLAMA_URL}`
      : 'chat: canned answers',
  )
  log(`new accounts start with ${START_CREDITS} credits`)
})
