/**
 * Adapted from OpenWhispr (https://github.com/OpenWhispr/openwhispr),
 * src/components/ui/MicPermissionWarning.tsx at commit 6d4a7d3.
 * Copyright (c) 2024 OpenWhispr Team. MIT License, full text in tools/notices/openwhispr.txt.
 *
 * Changes: the platform comes from the voice status instead of electronAPI; strings come
 * from VOICE_STRINGS; the sound and privacy buttons collapse into one "Open settings"
 * (the shell can open the privacy pane on macOS and Windows; Linux has none to open);
 * Tailwind/shadcn styling became the .voice-mic-warning rules on the warning tokens.
 */
import { useMemo } from 'react'
import { PRODUCT_NAME, type Lang } from '@genoffice/i18n'
import { voiceT } from './strings-voice'

type Platform = 'darwin' | 'win32' | 'linux'

interface MicPermissionWarningProps {
  readonly lang: Lang
  readonly platform: string
  /** what went wrong: access refused, or no usable input device (upstream's `error`) */
  readonly error: 'denied' | 'no-device' | 'failed' | null
  readonly onOpenPrivacySettings: () => void
}

function toPlatform(p: string): Platform {
  return p === 'darwin' || p === 'win32' || p === 'linux' ? p : 'win32'
}

export function MicPermissionWarning({
  lang,
  platform,
  error,
  onOpenPrivacySettings,
}: MicPermissionWarningProps) {
  const config = useMemo(() => {
    const p = toPlatform(platform)
    if (error === 'no-device' || error === 'failed') {
      return { message: voiceT(lang, 'micLinux'), showPrivacyButton: false }
    }
    return {
      message:
        p === 'darwin'
          ? voiceT(lang, 'micMac', { app: PRODUCT_NAME })
          : p === 'win32'
            ? voiceT(lang, 'micWin')
            : voiceT(lang, 'micLinux'),
      showPrivacyButton: p !== 'linux',
    }
  }, [lang, platform, error])

  return (
    <div className="voice-mic-warning" role="alert">
      <span className="voice-mic-warning-icon" aria-hidden>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        >
          <circle cx="8" cy="8" r="6.2" />
          <path d="M8 4.8v3.6M8 10.9v.1" strokeLinecap="round" />
        </svg>
      </span>
      <p className="voice-mic-warning-text">{config.message}</p>
      {config.showPrivacyButton && (
        <button type="button" className="voice-link-btn" onClick={onOpenPrivacySettings}>
          {voiceT(lang, 'openSettings')}
        </button>
      )}
    </div>
  )
}
