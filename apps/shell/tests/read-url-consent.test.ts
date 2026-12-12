import { describe, expect, it, vi } from 'vitest'
import {
  ensureReadUrlAllowed,
  READ_URL_DECLINED,
  userTypedUrls,
} from '../src/renderer/src/read-url-consent'

describe('read_url consent', () => {
  it('collects typed links with their exact query, trimming sentence punctuation', () => {
    const urls = userTypedUrls([
      'Summarize https://example.com/a?b=1&c=2. Also (see https://en.wikipedia.org/wiki/Foo_(bar)).',
      'and https://Example.com/x, please!',
    ])
    expect([...urls].sort()).toEqual([
      'https://en.wikipedia.org/wiki/Foo_(bar)',
      'https://example.com/a?b=1&c=2',
      'https://example.com/x',
    ])
  })

  it('reads a URL the user typed without asking', async () => {
    const confirm = vi.fn(() => false)
    await ensureReadUrlAllowed(
      'https://example.com/a?b=1',
      ['read https://example.com/a?b=1'],
      confirm,
    )
    expect(confirm).not.toHaveBeenCalled()
  })

  it('asks for a model-built URL or a changed query, and refuses on cancel', async () => {
    const history = ['read https://example.com/a?b=1']
    const confirm = vi.fn(() => false)
    await expect(
      ensureReadUrlAllowed('https://example.com/a?b=1&leak=secret', history, confirm),
    ).rejects.toThrow(READ_URL_DECLINED)
    expect(confirm).toHaveBeenCalledWith(
      'Allow Onyou Office to fetch this URL?\n\nhttps://example.com/a?b=1&leak=secret',
    )
    await expect(
      ensureReadUrlAllowed('https://evil.test/?q=data', history, confirm),
    ).rejects.toThrow(READ_URL_DECLINED)
    await expect(
      ensureReadUrlAllowed('https://evil.test/?q=data', history, () => true),
    ).resolves.toBeUndefined()
  })
})
