/**
 * Coded failures of the Antigravity (agy ACP) provider. The code is stable and
 * meant for the UI; the message is English diagnostic text.
 */
export type AntigravityErrorCode =
  /** The request is not a human-started interactive turn (batch, background or one-shot call). */
  | 'chat-only'
  /** The agent reported a tool run that was not on this turn's allowlist; the process was killed. */
  | 'unsafe-tools'
  /** `agy` was not found, or is older than the supported minimum. */
  | 'cli-missing'
  | 'cli-outdated'
  /** The signed-in plan is not a consumer subscription tier. */
  | 'not-subscription'
  /** The ACP stream broke the protocol (oversized line, invalid frame, unexpected exit). */
  | 'protocol'
  | 'aborted'

export class AntigravityError extends Error {
  constructor(
    readonly code: AntigravityErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'AntigravityError'
  }
}

export function isAntigravityError(
  error: unknown,
  code?: AntigravityErrorCode,
): error is AntigravityError {
  return error instanceof AntigravityError && (code === undefined || error.code === code)
}
