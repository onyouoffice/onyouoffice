import type { MenuItemConstructorOptions } from 'electron'
import { PRODUCT_CONTACT_EMAIL, PRODUCT_NAME, PRODUCT_REPO_SLUG } from '@genoffice/i18n'
import { safeExternalUrl } from '@genoffice/electron-utils/safe-external-url'

/**
 * Feedback links: the tab strip's feedback button and the Help menu both offer
 * "Email support" and "Report a problem on GitHub". The prefilled text carries
 * only the app version and the operating system, never file names, paths, the
 * user name or anything typed in the app.
 */
export interface FeedbackSystemInfo {
  /** app version, e.g. 0.9.0 */
  version: string
  /** process.platform */
  platform: string
  /** operating system version, e.g. 15.2 or 10.0.26100 */
  osVersion: string
  /** process.arch */
  arch: string
}

export type FeedbackStringKey = 'menuFeedbackEmail' | 'menuFeedbackGithub'

export const FEEDBACK_MENU_IDS = {
  email: 'feedback-email',
  github: 'feedback-github',
} as const

export const FEEDBACK_EMAIL_SUBJECT = `${PRODUCT_NAME} feedback`
export const FEEDBACK_ISSUE_TITLE = 'Problem: '
const ISSUES_NEW_URL = `https://github.com/${PRODUCT_REPO_SLUG}/issues/new`

export function osDisplayName(platform: string): string {
  if (platform === 'darwin') return 'macOS'
  if (platform === 'win32') return 'Windows'
  if (platform === 'linux') return 'Linux'
  return platform
}

/** Blank lines first so the writer starts at the top, then the version lines. */
export function feedbackBody(info: FeedbackSystemInfo): string {
  return [
    '',
    '',
    '---',
    `App: ${PRODUCT_NAME} ${info.version}`,
    `OS: ${osDisplayName(info.platform)} ${info.osVersion} (${info.arch})`,
  ].join('\n')
}

/** mailto: with encodeURIComponent (URLSearchParams would turn spaces into "+",
 *  which mail clients show literally). */
export function feedbackMailtoUrl(info: FeedbackSystemInfo): string {
  return `mailto:${PRODUCT_CONTACT_EMAIL}?subject=${encodeURIComponent(
    FEEDBACK_EMAIL_SUBJECT,
  )}&body=${encodeURIComponent(feedbackBody(info))}`
}

export function feedbackIssueUrl(info: FeedbackSystemInfo): string {
  return `${ISSUES_NEW_URL}?title=${encodeURIComponent(
    FEEDBACK_ISSUE_TITLE,
  )}&body=${encodeURIComponent(feedbackBody(info))}`
}

/** Both links through the suite's external-URL gate; null when one is refused. */
export function feedbackLinks(info: FeedbackSystemInfo): {
  email: string | null
  github: string | null
} {
  return {
    email: safeExternalUrl(feedbackMailtoUrl(info), { allowedProtocols: ['mailto:'] }),
    github: safeExternalUrl(feedbackIssueUrl(info), { allowedProtocols: ['https:'] }),
  }
}

/** The two feedback entries, shared by the tab strip popup and the Help menu. */
export function feedbackMenuItems(
  info: FeedbackSystemInfo,
  label: (key: FeedbackStringKey) => string,
  openExternal: (url: string) => void,
): MenuItemConstructorOptions[] {
  const links = feedbackLinks(info)
  return [
    {
      id: FEEDBACK_MENU_IDS.email,
      label: label('menuFeedbackEmail'),
      enabled: links.email !== null,
      click: () => {
        if (links.email) openExternal(links.email)
      },
    },
    {
      id: FEEDBACK_MENU_IDS.github,
      label: label('menuFeedbackGithub'),
      enabled: links.github !== null,
      click: () => {
        if (links.github) openExternal(links.github)
      },
    },
  ]
}
