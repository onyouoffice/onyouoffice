import type { ReactNode } from 'react'
import appIconUrl from './assets/app-icon.png'
import { ProviderLogo } from './provider-logos'

/**
 * The square tile in front of a Plugins row, the detail page's header and its
 * component card. A program with an official mark shows that mark; skills and
 * unbranded MCP servers get one calm monochrome tile with a stroke glyph for
 * what they do. Marks are plain paths (no <defs> ids), so any number of tiles
 * can share one page. Sizes live in CSS (`.plg-tile-xs|sm|lg`).
 */
export interface PluginTileItem {
  key: string
  kind: 'connector' | 'skill'
  icon: string
  title: string
  category?: string
  badges?: string[]
}

/** xs 24px (detail component card), sm 36px (list rows), lg 48px (detail header) */
export type PluginTileSize = 'xs' | 'sm' | 'lg'

// ── frames ──────────────────────────────────────────────

function Frame({
  className,
  size,
  children,
}: {
  className: string
  size: PluginTileSize
  children: ReactNode
}) {
  return (
    <span className={`plg-tile plg-tile-${size} ${className}`} aria-hidden="true">
      {children}
    </span>
  )
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      className="plg-glyph"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

function Mark({ viewBox, children }: { viewBox: string; children: ReactNode }) {
  return (
    <svg className="plg-mark" viewBox={viewBox} fill="none">
      {children}
    </svg>
  )
}

// ── connector marks ─────────────────────────────────────

const GOOGLE_DRIVE = (
  <Mark viewBox="0 0 87.3 78">
    <path
      d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
      fill="#0066DA"
    />
    <path
      d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z"
      fill="#00AC47"
    />
    <path
      d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
      fill="#EA4335"
    />
    <path
      d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
      fill="#00832D"
    />
    <path
      d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
      fill="#2684FC"
    />
    <path
      d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
      fill="#FFBA00"
    />
  </Mark>
)

const ICLOUD = (
  <svg className="plg-mark" viewBox="0 0 24 24">
    <path
      d="M7.4 18.6h10a3.9 3.9 0 0 0 .6-7.75 5.6 5.6 0 0 0-10.7-1.3A4.55 4.55 0 0 0 7.4 18.6z"
      fill="currentColor"
    />
  </svg>
)

const ONEDRIVE = (
  <Mark viewBox="0 0 24 24">
    <path d="M9.6 9.9a5.4 5.4 0 0 1 9.8 1.1 3.6 3.6 0 0 1 .4 7.1H12z" fill="#0364B8" />
    <path d="M6.9 18.1a3.9 3.9 0 0 1-.4-7.8 5 5 0 0 1 8.9-.9l-4 8.7z" fill="#0078D4" />
    <path
      d="M19.4 11a3.6 3.6 0 0 1 2.4 5.6 3.4 3.4 0 0 1-2.4 1.5H6.9a3.9 3.9 0 0 1-3.5-2.1z"
      fill="#28A8EA"
    />
  </Mark>
)

const DROPBOX = (
  <Mark viewBox="0 0 43 40">
    <path
      d="M12.5 0 0 8.1l8.6 6.9 12.6-7.8L12.5 0zM0 21.9l12.5 8.2 8.7-7.3-12.6-7.8L0 21.9zm21.2.9 8.7 7.3 12.5-8.2-8.6-6.9-12.6 7.8zm21.2-14.7L29.9 0l-8.7 7.2 12.6 7.8 8.6-6.9zM21.3 24.4l-8.8 7.3-3.7-2.5v2.8l12.5 7.5 12.5-7.5v-2.8l-3.8 2.5-8.7-7.3z"
      fill="#0061FF"
    />
  </Mark>
)

const CURSOR = (
  <Mark viewBox="0 0 24 24">
    <path d="M12 2.6 20.2 7.3v9.4L12 21.4l-8.2-4.7V7.3z" fill="#1E1E1E" />
    <path d="M12 2.6v9.4l8.2-4.7z" fill="#4A4A4A" />
    <path d="M12 12 3.8 7.3 12 21.4z" fill="#8A8A8A" />
  </Mark>
)

const TERMINAL = (
  <Glyph>
    <rect x="2.8" y="4" width="14.4" height="12" rx="2.2" />
    <path d="m6.2 8.4 2.2 1.8-2.2 1.8M10.4 12.4h3.4" />
  </Glyph>
)

const NOTION = (
  <Mark viewBox="0 0 24 24">
    <path
      d="M4.6 4.2 16.4 3l3 2.2v14.6L7.6 21l-3-2.6z"
      fill="#FFFFFF"
      stroke="#111111"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M8.6 17V8.2l6.6 8.8V7.6"
      stroke="#111111"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Mark>
)

const LINEAR = (
  <Mark viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="9.4" fill="#5E6AD2" />
    <path
      d="M5.4 12.6 11.4 18.6M5.9 9.2l8.9 8.9M7.7 6.6l9.7 9.7"
      stroke="#FFFFFF"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </Mark>
)

const GITHUB = (
  <svg className="plg-mark" viewBox="0 0 16 16">
    <path
      fill="currentColor"
      d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
    />
  </svg>
)

const SLACK = (
  <Mark viewBox="0 0 54 54">
    <path
      d="M19.712.133a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386h5.376V5.52A5.381 5.381 0 0 0 19.712.133m0 14.365H5.376A5.381 5.381 0 0 0 0 19.884a5.381 5.381 0 0 0 5.376 5.387h14.336a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386"
      fill="#36C5F0"
    />
    <path
      d="M53.76 19.884a5.381 5.381 0 0 0-5.376-5.386 5.381 5.381 0 0 0-5.376 5.386v5.387h5.376a5.381 5.381 0 0 0 5.376-5.387m-14.336 0V5.52A5.381 5.381 0 0 0 34.048.133a5.381 5.381 0 0 0-5.376 5.387v14.364a5.381 5.381 0 0 0 5.376 5.387 5.381 5.381 0 0 0 5.376-5.387"
      fill="#2EB67D"
    />
    <path
      d="M34.048 54a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386h-5.376v5.386A5.381 5.381 0 0 0 34.048 54m0-14.365h14.336a5.381 5.381 0 0 0 5.376-5.386 5.381 5.381 0 0 0-5.376-5.387H34.048a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386"
      fill="#ECB22E"
    />
    <path
      d="M0 34.249a5.381 5.381 0 0 0 5.376 5.386 5.381 5.381 0 0 0 5.376-5.386v-5.387H5.376A5.381 5.381 0 0 0 0 34.25m14.336-.001v14.364A5.381 5.381 0 0 0 19.712 54a5.381 5.381 0 0 0 5.376-5.387V34.25a5.381 5.381 0 0 0-5.376-5.387 5.381 5.381 0 0 0-5.376 5.387"
      fill="#E01E5A"
    />
  </Mark>
)

const FIGMA = (
  <svg className="plg-mark plg-mark-tall" viewBox="0 0 38 57" fill="none">
    <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" fill="#1ABCFE" />
    <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" fill="#0ACF83" />
    <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" fill="#FF7262" />
    <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" fill="#F24E1E" />
    <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" fill="#A259FF" />
  </svg>
)

const CLOUDFLARE = (
  <Mark viewBox="0 0 24 24">
    <path
      d="M16.6 17.2H4.4a3.3 3.3 0 0 1-.3-6.6 5 5 0 0 1 9.1-1.8 3.9 3.9 0 0 1 5.3 2.9z"
      fill="#F38020"
    />
    <path d="M17.8 17.2l1.4-4.4a2.9 2.9 0 0 1 2.7 4.4z" fill="#FAAE40" />
  </Mark>
)

const SENTRY = (
  <Mark viewBox="0 0 24 24">
    <path
      d="M3.4 18.8h3.4a6.8 6.8 0 0 0-3-5.4M8.4 18.8h-1.6M10.4 18.8h3a10.2 10.2 0 0 0-5.6-8.8L12 3.4l8.6 15.4h-3.8"
      stroke="#6C5FC7"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Mark>
)

const CONTEXT7 = (
  <svg
    className="plg-mark"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M10.6 7.4a4.8 4.8 0 1 0 0 9.2" />
    <path d="M13.4 7.4h5.2l-3.4 9.2" />
  </svg>
)

const DEEPWIKI = (
  <svg
    className="plg-mark"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.4 7.2c2.8-1.2 5.8-1 8.6.8v10.6c-2.8-1.8-5.8-2-8.6-.8zM12 8c2.8-1.8 5.8-2 8.6-.8v4" />
    <path
      d="M17.6 13.4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z"
      fill="currentColor"
      strokeWidth="1"
    />
  </svg>
)

// ── skill glyphs ────────────────────────────────────────

interface SkillDomain {
  test: RegExp
  glyph: ReactNode
}

const SKILL_DOMAINS: SkillDomain[] = [
  {
    test: /\b(deck|slides?|presentations?)/,
    glyph: (
      <Glyph>
        <rect x="2.8" y="3.2" width="14.4" height="9.6" rx="1.4" />
        <path d="M10 12.8v2.2M7 17.2l3-2.2 3 2.2M6.6 10.2V8.6M10 10.2V6.2M13.4 10.2V7.6" />
      </Glyph>
    ),
  },
  {
    test: /\bpdf/,
    glyph: (
      <Glyph>
        <path d="M5 2.8h6.6l3.6 3.6v10.8H5z" />
        <path d="M11.4 2.8v3.8h3.8M8 14.6l2-4.8 2 4.8M10 9.8v2.4" />
      </Glyph>
    ),
  },
  {
    test: /\b(summar|weekly-report|business-report|reports?\b)/,
    glyph: (
      <Glyph>
        <path d="M3.4 5h10M3.4 8.6h10M3.4 12.2h5.6M3.4 15.8h4" />
        <path
          d="M14.4 11.2l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z"
          fill="currentColor"
          strokeWidth="1"
        />
      </Glyph>
    ),
  },
  {
    test: /\btranslat/,
    glyph: (
      <Glyph>
        <path d="M2.6 15.4 5.8 6.6l3.2 8.8M3.8 12.4h4" />
        <path d="M11.2 5.4h6.2M14.3 3.6v1.8M12.4 5.4c.6 3.4 2.4 5.8 5 7M16.2 5.4c-.6 3.4-2.4 5.8-5 7M13.2 16.4h4.4" />
      </Glyph>
    ),
  },
  {
    test: /\b(proofread|writ|copy|email|proposal|seo\b|essay|blog)/,
    glyph: (
      <Glyph>
        <path d="M7.6 2.6l3.8 6-3.8 5-3.8-5z" />
        <path d="M7.6 7.8v2.2M7.6 13.6v3.6M12.2 14.6l1.7 1.7 3.4-3.6" />
      </Glyph>
    ),
  },
  {
    test: /\b(design|ui\b|ux\b|social|campaign|brand)/,
    glyph: (
      <Glyph>
        <rect x="2.8" y="2.8" width="14.4" height="14.4" rx="1.8" />
        <path d="M2.8 7h14.4M7.4 7v10.2M10.4 10.2h4M10.4 13.4h2.6" />
      </Glyph>
    ),
  },
  {
    test: /\b(goals?|okrs?\b|strateg|swot|business-plan|product-launch|roadmap)/,
    glyph: (
      <Glyph>
        <circle cx="10" cy="10" r="7" />
        <circle cx="10" cy="10" r="3.9" />
        <circle cx="10" cy="10" r="1" fill="currentColor" />
      </Glyph>
    ),
  },
  {
    test: /\b(transcri|audio|voice|speech|podcast)/,
    glyph: (
      <Glyph>
        <path d="M3.6 8.6v2.8M6.8 6v8M10 3.6v12.8M13.2 6.6v6.8M16.4 8.8v2.4" />
      </Glyph>
    ),
  },
  {
    test: /\b(meeting|interview|onboarding|performance|jobs?\b|resume|hiring|hr\b)/,
    glyph: (
      <Glyph>
        <rect x="2.8" y="4" width="14.4" height="12.8" rx="1.8" />
        <path d="M2.8 7.8h14.4M6.6 2.6v2.8M13.4 2.6v2.8M7 12.2l2 2 4-4" />
      </Glyph>
    ),
  },
  {
    test: /\b(research|survey|thesis|study|lesson|quiz|learn)/,
    glyph: (
      <Glyph>
        <path d="M10 5.4c-1.8-1.3-4.4-1.6-7-.8v10.6c2.6-.8 5.2-.5 7 .8 1.8-1.3 4.4-1.6 7-.8V4.6c-2.6-.8-5.2-.5-7 .8z" />
        <path d="M10 5.4V16" />
      </Glyph>
    ),
  },
  {
    test: /\b(knowledge|sop\b|capture|wiki|notes?\b)/,
    glyph: (
      <Glyph>
        <circle cx="5" cy="5.4" r="2" />
        <circle cx="15" cy="5.4" r="2" />
        <circle cx="10" cy="14.6" r="2" />
        <path d="M7 5.4h6M6 7.2l3 5.6M14 7.2l-3 5.6" />
      </Glyph>
    ),
  },
  {
    test: /\b(budget|financ|sales|kpis?\b|data\b|expense|invoice|tax\b|accounting|spreadsheet)/,
    glyph: (
      <Glyph>
        <path d="M3 16.8h14" />
        <rect x="4" y="10.4" width="2.6" height="4.4" rx=".5" />
        <rect x="8.7" y="7.2" width="2.6" height="7.6" rx=".5" />
        <rect x="13.4" y="4" width="2.6" height="10.8" rx=".5" />
      </Glyph>
    ),
  },
  {
    test: /\b(nda\b|contract|labou?r|polic|terms|legal|complian|privacy)/,
    glyph: (
      <Glyph>
        <path d="M10 2.6l6 2.4v4.6c0 3.8-2.6 6.6-6 7.8-3.4-1.2-6-4-6-7.8V5z" />
        <path d="M7.2 10l2 2 3.8-4" />
      </Glyph>
    ),
  },
]

const SKILL_FALLBACK = (
  <Glyph>
    <path d="M5 2.8h6.2l3.8 3.8v10.6H5z" />
    <path d="M11.2 2.8v3.8H15" />
    <path d="M10 8.8l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="currentColor" strokeWidth="1" />
  </Glyph>
)

// ── unbranded MCP servers ───────────────────────────────

const PLUG = (
  <Glyph>
    <path d="M7.2 2.8v3.4M12.8 2.8v3.4" />
    <path d="M5 6.2h10v3.2a5 5 0 0 1-10 0z" />
    <path d="M10 14.4v2.8" />
  </Glyph>
)

// ── connector routing ───────────────────────────────────

const BRANDS: { test: RegExp; node: ReactNode; className: string }[] = [
  { test: /notion/, node: NOTION, className: 'plg-tile-brand' },
  { test: /linear/, node: LINEAR, className: 'plg-tile-brand' },
  { test: /github/, node: GITHUB, className: 'plg-tile-brand' },
  { test: /slack/, node: SLACK, className: 'plg-tile-brand' },
  { test: /figma/, node: FIGMA, className: 'plg-tile-brand' },
  { test: /cloudflare/, node: CLOUDFLARE, className: 'plg-tile-brand' },
  { test: /sentry/, node: SENTRY, className: 'plg-tile-brand' },
  { test: /context7/, node: CONTEXT7, className: 'plg-tile-context7' },
  { test: /deepwiki/, node: DEEPWIKI, className: 'plg-tile-deepwiki' },
]

function connectorTile(item: PluginTileItem, size: PluginTileSize): ReactNode {
  const key = item.key.toLowerCase()
  const title = item.title ?? ''
  const hay = `${key} ${title.toLowerCase()}`
  const brand = (className: string, node: ReactNode) => (
    <Frame className={className} size={size}>
      {node}
    </Frame>
  )

  if (
    /google-?drive|google-oauth/.test(key) ||
    /^google drive/i.test(title) ||
    (item.icon === 'drive' && key.includes('google'))
  )
    return brand('plg-tile-brand', GOOGLE_DRIVE)
  if (hay.includes('icloud')) return brand('plg-tile-icloud', ICLOUD)
  if (hay.includes('onedrive')) return brand('plg-tile-brand', ONEDRIVE)
  if (hay.includes('dropbox')) return brand('plg-tile-brand', DROPBOX)
  if (key === 'mcp' || title.includes('Onyou Office'))
    return brand('plg-tile-brand', <img src={appIconUrl} alt="" className="plg-tile-img" />)

  if (/\bclaude|anthropic/.test(hay))
    return brand('plg-tile-brand plg-tile-provider', <ProviderLogo id="anthropic" />)
  if (/\bcodex|openai/.test(hay))
    return brand('plg-tile-brand plg-tile-provider', <ProviderLogo id="openai" />)
  if (/gemini|antigravity/.test(hay))
    return brand('plg-tile-brand plg-tile-provider', <ProviderLogo id="google" />)
  if (/\bcursor\b/.test(hay)) return brand('plg-tile-brand plg-tile-light-plate', CURSOR)

  // `io.github.<owner>/…` is a registry namespace, not GitHub the product
  const brandKey = key.replace(/^remote:io\.github\.(?!github\/)/, 'remote:')
  const brandHay = `${brandKey} ${title.toLowerCase()}`
  for (const b of BRANDS) if (b.test.test(brandHay)) return brand(b.className, b.node)

  return brand(
    'plg-tile-minimal',
    item.icon === 'agent' || hay.includes('.agents') ? TERMINAL : PLUG,
  )
}

function skillTile(item: PluginTileItem, size: PluginTileSize): ReactNode {
  const hay = [item.key, item.title, item.category ?? '', ...(item.badges ?? [])]
    .join(' ')
    .toLowerCase()
  const domain = SKILL_DOMAINS.find((d) => d.test.test(hay))
  return (
    <Frame className="plg-tile-minimal" size={size}>
      {domain ? domain.glyph : SKILL_FALLBACK}
    </Frame>
  )
}

export function PluginTile({ item, size = 'sm' }: { item: PluginTileItem; size?: PluginTileSize }) {
  return <>{item.kind === 'skill' ? skillTile(item, size) : connectorTile(item, size)}</>
}
