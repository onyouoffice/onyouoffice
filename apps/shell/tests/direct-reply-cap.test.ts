import { describe, expect, it } from 'vitest'

import { MESSAGE_TEXT_MAX_CHARS } from '@genoffice/project-store'
import { HOSTED_RUN_REPLY_MAX_CHARS } from '../../../packages/ui/src/hosted-run'
import { DIRECT_REPLY_MAX_CHARS } from '../src/main/document-work'

describe('direct reply cap', () => {
  it('a direct reply the shell passes on is stored whole by the chat store', () => {
    expect(DIRECT_REPLY_MAX_CHARS).toBeLessThanOrEqual(MESSAGE_TEXT_MAX_CHARS)
    // the editor never sends more than the shell keeps
    expect(HOSTED_RUN_REPLY_MAX_CHARS).toBeLessThanOrEqual(DIRECT_REPLY_MAX_CHARS)
  })
})
