import { describe, expect, it, vi } from 'vitest'
import { safeExternalUrl } from '@genoffice/electron-utils/safe-external-url'
import {
  FEEDBACK_MENU_IDS,
  feedbackBody,
  feedbackIssueUrl,
  feedbackLinks,
  feedbackMailtoUrl,
  feedbackMenuItems,
  osDisplayName,
  type FeedbackStringKey,
  type FeedbackSystemInfo,
} from '../src/main/feedback'
import { mainMenuStrings } from './helpers/main-menu-strings'

const info: FeedbackSystemInfo = {
  version: '0.9.0',
  platform: 'darwin',
  osVersion: '15.2',
  arch: 'arm64',
}

const expectedBody = '\n\n---\nApp: Onyou Office 0.9.0\nOS: macOS 15.2 (arm64)'

describe('feedback links', () => {
  it('names the three desktop systems', () => {
    expect(osDisplayName('darwin')).toBe('macOS')
    expect(osDisplayName('win32')).toBe('Windows')
    expect(osDisplayName('linux')).toBe('Linux')
    expect(osDisplayName('freebsd')).toBe('freebsd')
  })

  it('prefills a blank start, then only the version and the system', () => {
    expect(feedbackBody(info)).toBe(expectedBody)
  })

  it('builds a mailto link to support with an encoded subject and body', () => {
    const url = feedbackMailtoUrl(info)
    expect(url).toBe(
      'mailto:support@onyouoffice.com?subject=Onyou%20Office%20feedback&body=%0A%0A---%0AApp%3A%20Onyou%20Office%200.9.0%0AOS%3A%20macOS%2015.2%20(arm64)',
    )
    // spaces are %20, never "+", and no raw line breaks reach the OS handler
    expect(url).not.toContain('+')
    expect(url).not.toMatch(/[\n\r ]/)
    const parsed = new URL(url)
    expect(parsed.protocol).toBe('mailto:')
    expect(parsed.pathname).toBe('support@onyouoffice.com')
    const query = new URLSearchParams(parsed.search)
    expect(query.get('subject')).toBe('Onyou Office feedback')
    expect(query.get('body')).toBe(expectedBody)
  })

  it('builds a new-issue link on the public repository', () => {
    const url = feedbackIssueUrl(info)
    const parsed = new URL(url)
    expect(`${parsed.origin}${parsed.pathname}`).toBe(
      'https://github.com/onyouoffice/onyouoffice/issues/new',
    )
    expect(parsed.searchParams.get('title')).toBe('Problem: ')
    expect(parsed.searchParams.get('body')).toBe(expectedBody)
    expect(url).not.toContain('+')
  })

  it('encodes unusual version strings instead of breaking the query', () => {
    const odd = { ...info, version: '1.0.0-beta+1&x=y', osVersion: '10.0.26100' }
    const parsed = new URL(feedbackIssueUrl(odd))
    expect([...parsed.searchParams.keys()]).toEqual(['title', 'body'])
    expect(parsed.searchParams.get('body')).toContain('App: Onyou Office 1.0.0-beta+1&x=y')
    expect(new URL(feedbackMailtoUrl(odd)).searchParams.get('body')).toContain('1.0.0-beta+1&x=y')
  })

  it('passes both links through the external-URL gate', () => {
    expect(safeExternalUrl(feedbackMailtoUrl(info), { allowedProtocols: ['mailto:'] })).not.toBe(
      null,
    )
    expect(safeExternalUrl(feedbackIssueUrl(info))).not.toBe(null)
    expect(feedbackLinks(info)).toEqual({
      email: feedbackMailtoUrl(info),
      github: feedbackIssueUrl(info),
    })
  })

  it('carries no personal data: no user name, home folder, host name or file path', () => {
    const body = feedbackBody(info)
    for (const value of [process.env.USER, process.env.HOME, process.env.USERNAME]) {
      if (value) expect(body).not.toContain(value)
    }
    expect(body).not.toMatch(/[\\/]Users[\\/]|[\\/]home[\\/]|[A-Z]:\\/)
    expect(body.split('\n').filter(Boolean)).toEqual([
      '---',
      'App: Onyou Office 0.9.0',
      'OS: macOS 15.2 (arm64)',
    ])
  })
})

describe('feedback menu', () => {
  const label = (key: FeedbackStringKey) => mainMenuStrings.en[key as never] as string

  it('offers Email support and Report a problem on GitHub, in that order', () => {
    const items = feedbackMenuItems(info, label, () => {})
    expect(items.map((item) => [item.id, item.label, item.enabled])).toEqual([
      [FEEDBACK_MENU_IDS.email, 'Email support', true],
      [FEEDBACK_MENU_IDS.github, 'Report a problem on GitHub', true],
    ])
  })

  it('opens the prefilled links', () => {
    const open = vi.fn()
    const [email, github] = feedbackMenuItems(info, label, open)
    ;(email!.click as () => void)()
    ;(github!.click as () => void)()
    expect(open.mock.calls).toEqual([[feedbackMailtoUrl(info)], [feedbackIssueUrl(info)]])
  })

  it('has the labels in every language, written out in English and Korean', () => {
    for (const [lang, table] of Object.entries(mainMenuStrings)) {
      const t = table as unknown as Record<FeedbackStringKey, string>
      expect(t.menuFeedbackEmail, lang).toBeTruthy()
      expect(t.menuFeedbackGithub, lang).toBeTruthy()
    }
    const ko = mainMenuStrings.ko as unknown as Record<FeedbackStringKey, string>
    expect(ko.menuFeedbackEmail).toBe('지원팀에 메일 보내기')
    expect(ko.menuFeedbackGithub).toBe('GitHub에 문제 신고')
  })
})
