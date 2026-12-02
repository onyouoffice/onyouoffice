import { describe, expect, it } from 'vitest'
import { LANGS } from '../../i18n/src/index'
import { freeModelLimitText } from '../src/free-limit-text'
import { freeModelLimitOf, isAiOverloadedError } from '../src/overload-error'

describe('isAiOverloadedError', () => {
  it('matches the Genspark gateway 429 engine-overloaded body', () => {
    expect(
      isAiOverloadedError(
        new Error(
          'HTTP 429: {"error":{"message":"The engine is currently overloaded, please try again later","type":"engine_overloaded_error"}}',
        ),
      ),
    ).toBe(true)
  })

  it('matches provider-prefixed capacity/rate-limit HTTP statuses', () => {
    expect(isAiOverloadedError(new Error('Claude HTTP 529: overloaded_error'))).toBe(true)
    expect(isAiOverloadedError(new Error('Gemini HTTP 429: resource exhausted'))).toBe(true)
    expect(isAiOverloadedError(new Error('HTTP 503: upstream temporarily unavailable'))).toBe(true)
  })

  it('matches in-stream error notices that carry no HTTP status', () => {
    expect(isAiOverloadedError(new Error('Overloaded'))).toBe(true)
    expect(isAiOverloadedError(new Error('Rate limit exceeded, retry in 30s'))).toBe(true)
    expect(isAiOverloadedError(new Error('Resource has been exhausted (check quota).'))).toBe(true)
    expect(isAiOverloadedError('Too Many Requests')).toBe(true)
  })

  it('walks the cause chain', () => {
    const cause = new Error('HTTP 429: too many requests')
    expect(isAiOverloadedError(new Error('stream failed', { cause }))).toBe(true)
  })

  it('never claims credits-exhausted notices (a separate error class)', () => {
    expect(
      isAiOverloadedError(
        new Error('Your Genspark credits have been exhausted. Visit genspark.ai/pricing to top up'),
      ),
    ).toBe(false)
  })

  it('still exempts a credits-exhausted body that carries an HTTP status', () => {
    expect(
      isAiOverloadedError(
        new Error('HTTP 429: {"error":{"message":"Your Genspark credits have been exhausted"}}'),
      ),
    ).toBe(false)
    expect(
      isAiOverloadedError(new Error('HTTP 503: insufficient credits, top up to continue')),
    ).toBe(false)
  })

  it('keeps a rate limit transient when it only names the credits bucket', () => {
    expect(
      isAiOverloadedError(new Error('HTTP 429: rate limit: credits per minute exceeded')),
    ).toBe(true)
    expect(isAiOverloadedError(new Error('rate limit reached for your credit tier'))).toBe(false)
  })

  it('does not match other HTTP errors or generic failures', () => {
    expect(isAiOverloadedError(new Error('Claude HTTP 401: bad key'))).toBe(false)
    expect(isAiOverloadedError(new Error('HTTP 500: internal error'))).toBe(false)
    expect(isAiOverloadedError(new Error('fetch failed cause=ECONNRESET'))).toBe(false)
    expect(isAiOverloadedError(new Error('The model returned no content'))).toBe(false)
    expect(isAiOverloadedError(null)).toBe(false)
    expect(isAiOverloadedError(undefined)).toBe(false)
  })
})

describe('OpenRouter free-tier limits', () => {
  const body = (message: string) =>
    JSON.stringify({
      error: { message, code: 429, metadata: { error_type: 'rate_limit_exceeded' } },
    })

  it('classifies the 429 body as a rate limit, with or without the HTTP prefix', () => {
    const day = body(
      'Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day',
    )
    expect(isAiOverloadedError(new Error(`HTTP 429: ${day}`))).toBe(true)
    // in-stream notice: no status marker, and it names credits
    expect(isAiOverloadedError(new Error(day))).toBe(true)
    expect(freeModelLimitOf(new Error(day))).toBe('day')
    expect(
      freeModelLimitOf(new Error(`HTTP 429: ${body('Rate limit exceeded: free-models-per-min.')}`)),
    ).toBe('minute')
  })

  it('treats a bare rate limit on a :free model as the per-minute cap, and nothing else', () => {
    const err = new Error('HTTP 429: {"error":{"message":"Provider returned error","code":429}}')
    expect(freeModelLimitOf(err, 'qwen/qwen3-coder:free')).toBe('minute')
    expect(freeModelLimitOf(err, 'anthropic/claude-sonnet-5')).toBeNull()
    expect(freeModelLimitOf(new Error('HTTP 500: boom'), 'x:free')).toBeNull()
    // capacity on a free model is the generic "busy", not the per-minute cap
    expect(freeModelLimitOf(new Error('HTTP 503: upstream overloaded'), 'x:free')).toBeNull()
    expect(freeModelLimitOf(new Error('Claude HTTP 529: overloaded_error'), 'x:free')).toBeNull()
  })

  it('still leaves genuine credits-exhausted notices alone', () => {
    expect(
      isAiOverloadedError(new Error('Your credits have been exhausted. Visit pricing to top up')),
    ).toBe(false)
    expect(freeModelLimitOf(new Error('Your credits have been exhausted.'))).toBeNull()
  })

  it('has a message for each limit in every language, English as the fallback', () => {
    for (const lang of LANGS) {
      expect(freeModelLimitText(lang, 'minute')).toMatch(/20/)
      expect(freeModelLimitText(lang, 'day').length).toBeGreaterThan(10)
    }
    expect(freeModelLimitText('xx', 'minute')).toBe(freeModelLimitText('en', 'minute'))
  })
})
