import { app } from 'electron'
import { onyouRelayBaseUrl } from './onyou-relay'

/**
 * The Onyou AI development demo switch. Imported first in the shell main
 * process, before `@genoffice/i18n` evaluates ONYOU_AI_ENABLED there and
 * before any preload or renderer starts.
 *
 * On only when all three hold: the build is unpackaged, ONYOU_AI_DEV=1, and
 * ONYOU_AI_RELAY_URL is an http loopback address (a local fake or development
 * relay). Then it sets ONYOU_AI_DEV_ACTIVE=1, which the main process and the
 * preloads read. In every other case it removes that variable, so a
 * packaged build can never turn the feature on from the environment.
 *
 * Keep this module free of `@genoffice/*` imports: importing one would
 * evaluate the switch before the variable is settled.
 */
const ACTIVE = 'ONYOU_AI_DEV_ACTIVE'

function loopbackRelay(raw: string | undefined): boolean {
  const base = onyouRelayBaseUrl(raw, true)
  return !!base && base.startsWith('http:')
}

export const ONYOU_AI_DEV =
  !app.isPackaged &&
  process.env.ONYOU_AI_DEV === '1' &&
  loopbackRelay(process.env.ONYOU_AI_RELAY_URL)

if (ONYOU_AI_DEV) process.env[ACTIVE] = '1'
else delete process.env[ACTIVE]
