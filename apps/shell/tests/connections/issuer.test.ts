import { describe, expect, it, vi } from 'vitest'
import { checkIssuer, sameSite } from '../../src/main/connections/issuer'

/** discovery that found `issuer` with these endpoints; no login page vouches for anything */
function check(issuer: string, login: string, token: string) {
  const fetch = vi.fn(async () => new Response(null, { status: 404 }))
  const result = checkIssuer(
    {
      authorizationServerUrl: issuer,
      authorizationServerMetadata: {
        issuer,
        authorization_endpoint: login,
        token_endpoint: token,
        response_types_supported: ['code'],
      },
    },
    { fetch, issuers: new Set() },
  )
  return { result, fetch }
}

describe('a login page and a token endpoint on different hosts', () => {
  it('are accepted on subdomains of the issuer’s own domain', async () => {
    for (const [issuer, login, token] of [
      // what Figma and Box publish
      [
        'https://api.figma.com',
        'https://www.figma.com/oauth/mcp',
        'https://api.figma.com/v1/oauth/token',
      ],
      [
        'https://api.box.com',
        'https://account.box.com/api/oauth2/authorize',
        'https://api.box.com/oauth2/token',
      ],
      ['https://id.shop.co.uk', 'https://www.shop.co.uk/login', 'https://api.shop.co.uk/token'],
    ] as const) {
      const { result, fetch } = check(issuer, login, token)
      await expect(result, issuer).resolves.toMatchObject({ issuer, tokenEndpoint: token })
      expect(fetch).not.toHaveBeenCalled()
    }
  })

  it('are refused when any of the three is somewhere else', async () => {
    for (const [issuer, login, token] of [
      // a foreign token host, a foreign issuer, a look-alike
      ['https://api.figma.com', 'https://www.figma.com/oauth', 'https://evil.com/token'],
      ['https://evil.com', 'https://www.figma.com/oauth', 'https://evil.com/token'],
      ['https://evil.com', 'https://www.figma.com/oauth', 'https://api.figma.com/token'],
      ['https://a.evil.com', 'https://www.figma.com/oauth', 'https://figma.com.evil.com/token'],
      // tenants of a shared host, and of a country suffix
      ['https://evil.github.io', 'https://victim.github.io/login', 'https://evil.github.io/token'],
      [
        'https://evil.x.workers.dev',
        'https://victim.y.workers.dev/login',
        'https://evil.x.workers.dev/token',
      ],
      ['https://evil.co.uk', 'https://victim.co.uk/login', 'https://evil.co.uk/token'],
    ] as const) {
      await expect(check(issuer, login, token).result, `${login} ${token}`).rejects.toMatchObject({
        code: 'sign-in-unsafe',
      })
    }
  })

  it('never count as one site by address, single label or unlisted suffix', () => {
    const same = (...hosts: string[]) => sameSite(hosts.map((h) => new URL(`https://${h}`)))
    expect(same('a.example.com', 'b.example.com', 'example.com')).toBe(true)
    expect(same('one.workers.dev', 'a.one.workers.dev')).toBe(true)
    for (const host of [
      '10.0.0.1',
      '203.0.113.7',
      '[2001:db8::1]',
      'intranet',
      'localhost',
      'com',
      'github.io',
      'a.corp',
    ])
      expect(same(host, host), host).toBe(false)
    expect(same('a.files.corp', 'b.files.corp')).toBe(false)
  })
})
