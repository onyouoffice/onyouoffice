import type { ConnectionErrorCode } from '../../shared/connections-api'

/** A failure with a code the renderer can word; `detail` never holds a secret */
export class ConnectionError extends Error {
  constructor(
    readonly code: ConnectionErrorCode,
    message: string,
    readonly detail?: string,
  ) {
    super(message)
    this.name = 'ConnectionError'
  }
}

/** The first line of an error, without anything that looks like a credential */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message
    .split('\n')[0]!
    .replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/gi, '$1')
    .replace(
      /(bearer|token|code|key|secret)(["']?\s*[=:]?\s*["']?)[A-Za-z0-9._~+/-]{12,}/gi,
      '$1$2•••',
    )
    .slice(0, 240)
}
