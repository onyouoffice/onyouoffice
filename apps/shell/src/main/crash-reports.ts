import { randomBytes } from 'node:crypto'

/**
 * Opt-in crash reports, sent to a Sentry project as plain event envelopes.
 *
 * Small on purpose: no SDK, no integrations, no breadcrumbs, no native
 * minidumps (process memory can hold document text). What a report carries:
 * - the error type, a shortened and scrubbed message, and stack frames
 *   (code file names inside the app, function names, line/column)
 * - app version, OS name/version, Electron version, and which process failed
 *
 * Never sent: document contents, chat text, prompts, file names of user files,
 * account identity, host name, IP-derived user data. Paths, user names and
 * email addresses are scrubbed from every string before it leaves the app.
 *
 * Gates (all must pass for a network request):
 * - a DSN compiled into the build (ONYOU_SENTRY_DSN at build time); empty → no reporter
 * - the user's explicit consent (CRASH_REPORTS_ENABLED_KEY === true), checked per report
 */

/** app-settings.json key: true only after explicit consent; absent/false = off */
export const CRASH_REPORTS_ENABLED_KEY = 'crashReportsEnabled'

export function crashReportsEnabledFrom(settings: Record<string, unknown>): boolean {
  return settings[CRASH_REPORTS_ENABLED_KEY] === true
}

export interface SentryDsn {
  publicKey: string
  /** https://host[:port][/path] without the trailing slash */
  origin: string
  projectId: string
}

/** Parse `https://<key>@<host>[/<path>]/<project>`; null for anything else. */
export function parseSentryDsn(dsn: string | undefined | null): SentryDsn | null {
  const raw = (dsn ?? '').trim()
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !url.username) return null
  const parts = url.pathname.split('/').filter(Boolean)
  const projectId = parts.pop()
  if (!projectId || !/^\d+$/.test(projectId)) return null
  const path = parts.length ? `/${parts.join('/')}` : ''
  return { publicKey: url.username, origin: `${url.protocol}//${url.host}${path}`, projectId }
}

export interface ScrubContext {
  /** the user's home directory, replaced with `~` */
  homeDir?: string
  /** the OS user name, replaced wherever it appears as a word */
  userName?: string
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Remove user names, home paths and email addresses from any text. */
export function scrubText(text: string, ctx: ScrubContext = {}): string {
  let out = text
  const home = ctx.homeDir?.replace(/[\\/]+$/, '')
  if (home && home.length > 1) {
    for (const variant of new Set([home, home.replace(/\\/g, '/'), home.replace(/\//g, '\\')])) {
      out = out.replace(new RegExp(escapeRe(variant), 'gi'), '~')
    }
  }
  out = out
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '<email>')
    .replace(/(\/Users\/)[^/\s'"`):]+/g, '$1<user>')
    .replace(/(\/home\/)[^/\s'"`):]+/g, '$1<user>')
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)[^\\/\s'"`):]+/gi, '$1<user>')
  const user = ctx.userName?.trim()
  if (user && user.length >= 3) {
    out = out.replace(new RegExp(`\\b${escapeRe(user)}\\b`, 'gi'), '<user>')
  }
  return out
}

export const MAX_MESSAGE_LENGTH = 120

/**
 * Error messages are where document or prompt text can leak (a parser quoting
 * the input, a failed request echoing the body), so the message keeps only its
 * shape: quoted parts and file paths are replaced, and it is cut short.
 */
export function scrubMessage(message: string, ctx: ScrubContext = {}): string {
  const shaped = scrubText(message, ctx)
    .replace(/(["'`“‘])[^"'`”’\n]{1,}?(["'`”’])/g, '<redacted>')
    // a path's end cannot be told apart once names contain spaces, so
    // everything from the first path onward is dropped
    .replace(
      /(^|[\s(=:,[])(?:file:|~[\\/]|[A-Za-z]:[\\/]|\\\\|\/[^\s/]|\.{1,2}[\\/]).*$/s,
      '$1<path>',
    )
    .replace(/\s+/g, ' ')
    .trim()
  return shaped.length > MAX_MESSAGE_LENGTH ? `${shaped.slice(0, MAX_MESSAGE_LENGTH)}…` : shaped
}

export interface StackFrame {
  filename: string
  function?: string
  lineno?: number
  colno?: number
  in_app: boolean
}

/**
 * Reduce a code location to where it sits inside the app: the part after
 * `app.asar/`, `/out/` or `node_modules/`; otherwise only the file name.
 */
export function scrubFrameFile(file: string): string {
  const clean = file.replace(/[?#].*$/, '').replace(/\\/g, '/')
  if (/^node:/.test(clean)) return clean
  for (const marker of ['app.asar/', 'node_modules/', '/out/', '/src/']) {
    const at = clean.lastIndexOf(marker)
    if (at >= 0) return `app:///${marker.replace(/^\//, '')}${clean.slice(at + marker.length)}`
  }
  const base = clean.split('/').pop() || '<anonymous>'
  return `app:///${base}`
}

const MAX_FRAMES = 50

/** Parse V8 stack lines into Sentry frames, oldest call first. */
export function parseStack(stack: string | undefined): StackFrame[] {
  if (!stack) return []
  const frames: StackFrame[] = []
  for (const line of stack.split('\n')) {
    const m =
      /^\s*at (?:(.+?) \()?((?:[a-z]+:\/\/\/?|node:)?[^()]+?):(\d+):(\d+)\)?\s*$/i.exec(line) ??
      null
    if (!m) continue
    const [, fn, file, lineno, colno] = m
    const filename = scrubFrameFile(file!)
    frames.push({
      filename,
      ...(fn ? { function: fn.replace(/[^\w$.<>[\] ]/g, '').slice(0, 120) } : {}),
      lineno: Number(lineno),
      colno: Number(colno),
      in_app: !filename.includes('node_modules/') && !filename.startsWith('node:'),
    })
    if (frames.length >= MAX_FRAMES) break
  }
  return frames.reverse()
}

export type CrashSource = 'main' | 'renderer' | 'process-gone'

export interface CrashInput {
  name?: unknown
  message?: unknown
  stack?: unknown
}

export interface CrashContext extends ScrubContext {
  appVersion: string
  osName: string
  osVersion: string
  electronVersion: string
}

const str = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.slice(0, max) : ''

export interface SentryEvent {
  event_id: string
  timestamp: number
  platform: 'node'
  level: 'error' | 'fatal'
  release: string
  environment: 'production'
  tags: { process: CrashSource }
  contexts: {
    os: { name: string; version: string }
    app: { app_version: string }
    runtime: { name: 'electron'; version: string }
  }
  exception: {
    values: { type: string; value: string; stacktrace?: { frames: StackFrame[] } }[]
  }
}

/** Build the whole event from an allow-list; nothing else from the error is copied. */
export function buildCrashEvent(
  input: CrashInput,
  source: CrashSource,
  ctx: CrashContext,
  eventId: string = randomBytes(16).toString('hex'),
  now: number = Date.now(),
): SentryEvent {
  const type = str(input.name, 80).replace(/[^\w$.]/g, '') || 'Error'
  const frames = parseStack(str(input.stack, 16_000))
  return {
    event_id: eventId,
    timestamp: now / 1000,
    platform: 'node',
    level: source === 'process-gone' ? 'fatal' : 'error',
    release: `onyou-office@${ctx.appVersion}`,
    environment: 'production',
    tags: { process: source },
    contexts: {
      os: { name: ctx.osName, version: scrubText(ctx.osVersion, ctx) },
      app: { app_version: ctx.appVersion },
      runtime: { name: 'electron', version: ctx.electronVersion },
    },
    exception: {
      values: [
        {
          type,
          value: scrubMessage(str(input.message, 4_000), ctx),
          ...(frames.length ? { stacktrace: { frames } } : {}),
        },
      ],
    },
  }
}

export function envelopeUrl(dsn: SentryDsn): string {
  return `${dsn.origin}/api/${dsn.projectId}/envelope/`
}

export function encodeEnvelope(event: SentryEvent, sentAt: Date = new Date()): string {
  const header = JSON.stringify({ event_id: event.event_id, sent_at: sentAt.toISOString() })
  const item = JSON.stringify({ type: 'event', content_type: 'application/json' })
  return `${header}\n${item}\n${JSON.stringify(event)}\n`
}

export interface CrashReporter {
  /** true when a valid DSN is compiled in (reports are still consent-gated) */
  readonly active: boolean
  /** never throws; resolves true when a report was accepted for sending */
  capture(input: CrashInput, source: CrashSource): Promise<boolean>
}

export interface CrashReporterOptions {
  dsn: string | undefined
  /** read at every report so turning the setting off stops sending at once */
  isEnabled: () => boolean
  context: () => CrashContext
  fetch?: typeof fetch
  /** reports per app session; later ones are dropped */
  maxPerSession?: number
}

export const NOOP_CRASH_REPORTER: CrashReporter = {
  active: false,
  capture: async () => false,
}

export function createCrashReporter(options: CrashReporterOptions): CrashReporter {
  const dsn = parseSentryDsn(options.dsn)
  if (!dsn) return NOOP_CRASH_REPORTER
  const doFetch = options.fetch ?? fetch
  const max = options.maxPerSession ?? 10
  const seen = new Set<string>()
  let sent = 0
  let blocked = false
  const url = envelopeUrl(dsn)

  return {
    active: true,
    async capture(input, source) {
      try {
        if (blocked || sent >= max || !options.isEnabled()) return false
        const event = buildCrashEvent(input, source, options.context())
        const value = event.exception.values[0]!
        const top = value.stacktrace?.frames.at(-1)
        const key = `${source}|${value.type}|${value.value}|${top?.filename}:${top?.lineno}`
        if (seen.has(key)) return false
        seen.add(key)
        sent += 1
        const res = await doFetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-sentry-envelope',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${dsn.publicKey}, sentry_client=onyou-office/${event.contexts.app.app_version}`,
          },
          body: encodeEnvelope(event),
          signal: AbortSignal.timeout(10_000),
        })
        // rate limited or rejected: stay quiet for the rest of the session
        if (res.status === 429 || res.status === 401 || res.status === 403) blocked = true
        return res.ok
      } catch {
        return false
      }
    },
  }
}
