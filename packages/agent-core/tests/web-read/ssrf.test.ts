import { describe, expect, it } from 'vitest'
import {
  checkTarget,
  checkUrlSyntax,
  defaultLookup,
  isPublicAddress,
  parseIPv6,
  UrlBlockedError,
  type LookupFn,
} from '../../src/web-read/ssrf'

const lookupOf =
  (...addresses: string[]): LookupFn =>
  async () =>
    addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }) as const)

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    if (error instanceof UrlBlockedError) return error.reason
    throw error
  }
  return 'allowed'
}

describe('isPublicAddress: IPv4', () => {
  it.each([
    '0.0.0.0',
    '0.1.2.3',
    '10.0.0.1',
    '10.255.255.255',
    '100.64.0.1',
    '100.127.255.254',
    '127.0.0.1',
    '127.255.255.255',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.0.0.8',
    '192.0.2.1',
    '192.168.1.1',
    '198.18.0.1',
    '198.51.100.7',
    '203.0.113.9',
    '224.0.0.1',
    '239.255.255.250',
    '240.0.0.1',
    '255.255.255.255',
  ])('blocks %s', (ip) => expect(isPublicAddress(ip)).toBe(false))

  it.each([
    '1.1.1.1',
    '8.8.8.8',
    '93.184.216.34',
    '172.15.255.255',
    '172.32.0.1',
    '100.128.0.1',
    '11.0.0.1',
  ])('allows %s', (ip) => expect(isPublicAddress(ip)).toBe(true))

  it('treats malformed input as not public', () => {
    for (const bad of ['', '1.2.3', '1.2.3.256', '01.2.3.4.5', 'example.com', '::g']) {
      expect(isPublicAddress(bad)).toBe(false)
    }
  })
})

describe('isPublicAddress: IPv6', () => {
  it.each([
    '::',
    '::1',
    '[::1]',
    '0:0:0:0:0:0:0:1',
    'fc00::1',
    'fd12:3456:789a::1',
    'fe80::1',
    'febf::1',
    'fec0::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:8.8.8.8', // IPv4-mapped is refused outright
    '::ffff:a9fe:a9fe',
    '::127.0.0.1', // IPv4-compatible
    '64:ff9b::a9fe:a9fe', // NAT64
    '100::1',
    '2001:db8::1',
    '2001::1', // Teredo
    '2002:7f00:1::1', // 6to4 of 127.0.0.1
    '2002:a9fe:a9fe::1', // 6to4 of 169.254.169.254
    '3fff::1',
    'fe80::1%en0',
  ])('blocks %s', (ip) => expect(isPublicAddress(ip)).toBe(false))

  it.each([
    '2606:4700:4700::1111',
    '2001:4860:4860::8888',
    '2a00:1450:4001:80b::200e',
    '2002:808:808::1',
  ])('allows %s', (ip) => expect(isPublicAddress(ip)).toBe(true))

  it('parses compressed and embedded forms', () => {
    expect(parseIPv6('::ffff:1.2.3.4')).toEqual([0, 0, 0, 0, 0, 0xffff, 0x0102, 0x0304])
    expect(parseIPv6('1::')).toEqual([1, 0, 0, 0, 0, 0, 0, 0])
    expect(parseIPv6('1:2:3:4:5:6:7:8')).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(parseIPv6('1::2::3')).toBeNull()
    expect(parseIPv6('1:2:3:4:5:6:7:8:9')).toBeNull()
    expect(parseIPv6('1:2:3:4:5:6:7::8')).toBeNull()
  })
})

describe('checkUrlSyntax', () => {
  const reason = (url: string): string => {
    try {
      checkUrlSyntax(url)
      return 'allowed'
    } catch (error) {
      return (error as UrlBlockedError).reason
    }
  }

  it('allows only http and https', () => {
    expect(reason('https://example.com/a')).toBe('allowed')
    expect(reason('http://example.com')).toBe('allowed')
    expect(reason('file:///etc/passwd')).toBe('scheme')
    expect(reason('data:text/html,hi')).toBe('scheme')
    expect(reason('javascript:alert(1)')).toBe('scheme')
    expect(reason('ftp://example.com')).toBe('scheme')
    expect(reason('gopher://example.com')).toBe('scheme')
    expect(reason('not a url')).toBe('invalid_url')
  })

  it('refuses credentials and unusual ports', () => {
    expect(reason('https://user:pass@example.com')).toBe('credentials')
    expect(reason('https://user@example.com')).toBe('credentials')
    expect(reason('http://example.com:22')).toBe('port')
    expect(reason('http://example.com:6379')).toBe('port')
    expect(reason('https://example.com:8443')).toBe('allowed')
    expect(reason('http://example.com:8080')).toBe('allowed')
  })

  it('refuses private IP literals in every spelling the URL parser accepts', () => {
    for (const url of [
      'http://127.0.0.1/',
      'http://2130706433/',
      'http://0x7f.1/',
      'http://0177.0.0.1/',
      'http://127.1/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://[::ffff:169.254.169.254]/latest/meta-data/',
      'http://169.254.169.254/latest/meta-data/',
      'http://0.0.0.0/',
      'http://[fd00::1]/',
    ]) {
      expect(reason(url), url).toBe('private_address')
    }
    expect(reason('http://8.8.8.8/')).toBe('allowed')
    expect(reason('http://[2606:4700:4700::1111]/')).toBe('allowed')
  })

  it('refuses local and single-label host names', () => {
    expect(reason('http://localhost/')).toBe('host')
    expect(reason('http://LOCALHOST./')).toBe('host')
    expect(reason('http://api.localhost/')).toBe('host')
    expect(reason('http://printer.local/')).toBe('host')
    expect(reason('http://metadata.google.internal/')).toBe('host')
    expect(reason('http://intranet/')).toBe('host')
  })
})

describe('checkTarget', () => {
  it('pins the first validated address', async () => {
    const target = await checkTarget(
      'https://example.com/x',
      lookupOf('93.184.216.34', '2606:2800::1'),
    )
    expect(target.address).toEqual({ address: '93.184.216.34', family: 4 })
    expect(target.url.href).toBe('https://example.com/x')
  })

  it('rejects a host when any resolved address is private', async () => {
    expect(await reasonOf(checkTarget('https://a.example.com', lookupOf('127.0.0.1')))).toBe(
      'private_address',
    )
    expect(
      await reasonOf(checkTarget('https://a.example.com', lookupOf('93.184.216.34', '10.0.0.5'))),
    ).toBe('private_address')
    expect(await reasonOf(checkTarget('https://a.example.com', lookupOf('::ffff:10.0.0.5')))).toBe(
      'private_address',
    )
    expect(await reasonOf(checkTarget('https://a.example.com', lookupOf('fe80::1')))).toBe(
      'private_address',
    )
  })

  it('rejects unresolvable hosts and empty answers', async () => {
    expect(await reasonOf(checkTarget('https://a.example.com', lookupOf()))).toBe('dns')
    const failing: LookupFn = async () => {
      throw new Error('ENOTFOUND')
    }
    expect(await reasonOf(checkTarget('https://a.example.com', failing))).toBe('dns')
  })

  it('does not resolve IP literals', async () => {
    const never: LookupFn = async () => {
      throw new Error('lookup must not run')
    }
    const target = await checkTarget('http://[2606:4700:4700::1111]/', never)
    expect(target.address).toEqual({ address: '2606:4700:4700::1111', family: 6 })
  })
})

describe('defaultLookup', () => {
  it('returns every address of a host through node:dns (localhost, no network)', async () => {
    const addresses = await defaultLookup('localhost')
    expect(addresses.length).toBeGreaterThan(0)
    for (const a of addresses) {
      expect([4, 6]).toContain(a.family)
      expect(isPublicAddress(a.address)).toBe(false)
    }
  })
})
