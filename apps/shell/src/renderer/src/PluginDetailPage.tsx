import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { PluginTile } from './PluginTile'

/**
 * Home › Plugins › one plugin, drawn in the page instead of the list: a
 * back link, a header (tile, name, kind, byline, main action), an overview
 * with a card for the connector or skill it brings, and a rail with the
 * developer, license, counts, what it can reach and where to read more.
 * The list's filter and search stay as they were behind it.
 */

export interface MenuAction {
  label: string
  onSelect: () => void
  danger?: boolean
  /** the main button, drawn last */
  primary?: boolean
}

/** what the detail page shows for one item */
export interface PluginDetail {
  tag: 'skill' | 'connector' | 'cloud'
  /** Official, Community, Built-in or Installed */
  pill: string
  /** who publishes it */
  author: string
  /** official, curated or built in */
  verified: boolean
  license: string
  /** the overview paragraphs */
  overview: string[]
  /** what it can reach */
  safety: string
  /** an https page about it */
  link?: { label: string; url: string }
  /** a skill's `/command` */
  command?: string
  /** a skill's full instructions: text at hand, or read when the page opens */
  body?: { text: string } | { load: () => Promise<string> }
  /** a remote connector */
  endpoint?: {
    url: string
    transport: string
    onCopyUrl: () => void
    onCopyConfig: () => void
  }
  /** a cloud drive */
  cloud?: { location: string; access: string; signIn?: MenuAction }
  /** the component card's state line and button */
  component: { status: string; action?: MenuAction }
  /** the header's buttons */
  actions: MenuAction[]
}

export interface PluginItem {
  key: string
  kind: 'connector' | 'skill'
  title: string
  description: string
  /** line 3 of a Popular row, before the counts */
  caption?: string
  /** a quiet badge after an installed row's title (Built-in, Connected) */
  badge?: string
  /** a Popular row: the verified seal, or a Community pill */
  seal?: 'verified' | 'community'
  /** a `/command`, matched by the search but never drawn on a row */
  command?: string
  stars?: number
  downloads?: number
  detail: PluginDetail
  /** directory: which list offers it */
  group?: 'cloud' | 'curated' | 'registry' | 'oss' | 'bundled'
  /** installed: an on/off switch */
  toggle?: { on: boolean; label: string; onChange: () => void }
  /** installed: the ··· menu */
  menu?: MenuAction[]
  /** installed: an operation of its own is running (the menu stays shut) */
  busy?: boolean
  /** directory: what + does */
  onAdd?: () => void
  /** directory: the + is replaced by this text while it runs */
  pendingText?: string
  /** directory: a live registry search result, already matched by the server */
  remote?: boolean
}

export interface PluginDetailText {
  back: string
  by: string
  developer: string
  verified: string
  license: string
  popularity: string
  safety: string
  learnMore: string
  tagSkill: string
  tagConnector: string
  tagCloud: string
  connectorUrl: string
  transport: string
  config: string
  copyUrl: string
  copyMcpJson: string
  location: string
  access: string
  command: string
  instructions: string
  loading: string
  loadFailed: string
  starsAria: string
  downloadsAria: string
}

export const fill = (text: string, params: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))

/** 35809 → 35.8k, 5782757 → 5.8M */
export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

/** ★ stars · ↓ downloads, when the item has them */
export function PluginStats({
  item,
  P,
}: {
  item: Pick<PluginItem, 'stars' | 'downloads'>
  P: Pick<PluginDetailText, 'starsAria' | 'downloadsAria'>
}) {
  const parts: ReactNode[] = []
  if (item.stars !== undefined)
    parts.push(
      <span
        key="stars"
        className="plg-stat"
        aria-label={fill(P.starsAria, { n: formatCount(item.stars) })}
      >
        <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="m6 1.2 1.45 2.95 3.25.47-2.35 2.3.55 3.23L6 8.62 3.1 10.15l.55-3.23L1.3 4.62l3.25-.47z"
            fill="currentColor"
          />
        </svg>
        {formatCount(item.stars)}
      </span>,
    )
  if (item.downloads !== undefined)
    parts.push(
      <span
        key="downloads"
        className="plg-stat"
        aria-label={fill(P.downloadsAria, { n: formatCount(item.downloads) })}
      >
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M6 1.8v6.6M3 5.6 6 8.6l3-3M2.4 10.4h7.2"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {formatCount(item.downloads)}
      </span>,
    )
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="plg-dot"> · </span>}
          {p}
        </Fragment>
      ))}
    </>
  )
}

export function VerifiedSeal({ label }: { label: string }) {
  return (
    <svg
      className="plg-seal"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      role="img"
      aria-label={label}
    >
      <path
        d="M8 1.6 9.6 3l2.1-.2.6 2 1.8 1.1-.8 2 .8 2-1.8 1.1-.6 2-2.1-.2L8 14.4 6.4 13l-2.1.2-.6-2-1.8-1.1.8-2-.8-2 1.8-1.1.6-2 2.1.2z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="m5.8 8.1 1.5 1.5 2.9-3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** an https address only, opened outside the app */
const openLink = (url: string) => {
  if (!/^https:\/\//i.test(url)) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

const CopyIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect
      x="5.2"
      y="5.2"
      width="8.4"
      height="8.4"
      rx="1.6"
      stroke="currentColor"
      strokeWidth="1.3"
    />
    <path
      d="M10.8 5.2V3.6a1.2 1.2 0 0 0-1.2-1.2H3.6a1.2 1.2 0 0 0-1.2 1.2v6a1.2 1.2 0 0 0 1.2 1.2h1.6"
      stroke="currentColor"
      strokeWidth="1.3"
    />
  </svg>
)

export function PluginDetailPage({
  item,
  P,
  disabled,
  escapeEnabled,
  onBack,
}: {
  item: PluginItem
  P: PluginDetailText
  /** another action is running */
  disabled: boolean
  /** false while a dialog over the page owns Escape */
  escapeEnabled: boolean
  onBack: () => void
}) {
  const d = item.detail
  const given = d.body && 'text' in d.body ? d.body.text : null
  const [loaded, setLoaded] = useState<{ state: 'loading' | 'ok' | 'error'; text: string }>({
    state: 'loading',
    text: '',
  })
  // the page is keyed by the item, so the body is read once per opening and a
  // late answer for an item that is no longer shown is dropped
  const load = d.body && 'load' in d.body ? d.body.load : null
  const loadRef = useRef(load)
  useEffect(() => {
    const read = loadRef.current
    if (!read) return
    let live = true
    read()
      .then((text) => live && setLoaded({ state: 'ok', text }))
      .catch(() => live && setLoaded({ state: 'error', text: '' }))
    return () => {
      live = false
    }
  }, [])

  const backRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true })
  }, [])

  const onBackRef = useRef(onBack)
  onBackRef.current = onBack
  useEffect(() => {
    if (!escapeEnabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      onBackRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [escapeEnabled])

  const tag = { skill: P.tagSkill, connector: P.tagConnector, cloud: P.tagCloud }[d.tag]
  const actions = [...d.actions.filter((a) => !a.primary), ...d.actions.filter((a) => a.primary)]
  const hasStats = item.stars !== undefined || item.downloads !== undefined

  const button = (a: MenuAction, extra = '') => (
    <button
      key={a.label}
      type="button"
      className={`plg-btn${a.primary ? ' primary' : ''}${a.danger ? ' danger' : ''}${extra}`}
      disabled={disabled}
      onClick={a.onSelect}
    >
      {a.label}
    </button>
  )

  const kv: [string, ReactNode][] = []
  if (d.endpoint) {
    const e = d.endpoint
    kv.push([
      P.connectorUrl,
      <span className="plg-kv-inline">
        <code className="plg-detail-url">{e.url}</code>
        <button
          type="button"
          className="plg-icon-btn plg-copy-btn"
          aria-label={P.copyUrl}
          title={P.copyUrl}
          disabled={disabled}
          onClick={e.onCopyUrl}
        >
          <CopyIcon />
        </button>
      </span>,
    ])
    kv.push([P.transport, e.transport])
    kv.push([
      P.config,
      <button
        type="button"
        className="plg-btn plg-btn-sm"
        disabled={disabled}
        onClick={e.onCopyConfig}
      >
        {P.copyMcpJson}
      </button>,
    ])
  }
  if (d.cloud) {
    kv.push([P.location, d.cloud.location])
    kv.push([P.access, d.cloud.access])
  }
  if (d.command) kv.push([P.command, <code className="plg-kv-code">{d.command}</code>])

  return (
    <div className="plg-detail-page" data-key={item.key}>
      <button type="button" className="plg-back-btn" ref={backRef} onClick={onBack}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M13 8H3.4M7.4 3.6 3 8l4.4 4.4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {P.back}
      </button>

      <header className="plg-detail-hero">
        <PluginTile item={{ ...item, icon: '' }} size="lg" />
        <div className="plg-detail-heading">
          <div className="plg-detail-title-row">
            <h1 className="plg-detail-title">{item.title}</h1>
            <span className="plg-detail-tag">{d.pill}</span>
          </div>
          <p className="plg-detail-byline">
            {fill(P.by, { name: d.author })}
            {item.description && <> · {item.description}</>}
          </p>
        </div>
        <div className="plg-detail-actions">
          {item.toggle && (
            <button
              type="button"
              className="plg-switch"
              role="switch"
              aria-checked={item.toggle.on}
              aria-label={item.toggle.label}
              disabled={disabled}
              onClick={item.toggle.onChange}
            />
          )}
          {actions.map((a) => button(a))}
        </div>
      </header>
      <hr className="plg-detail-rule" />

      <div className="plg-detail-columns">
        <div className="plg-detail-main">
          <div className="plg-detail-overview">
            {d.overview.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>

          <h2 className="plg-detail-subhead">{d.tag === 'skill' ? P.tagSkill : P.tagConnector}</h2>
          <div className="plg-component-card">
            <div className="plg-component-head">
              <PluginTile item={{ ...item, icon: '' }} size="xs" />
              <span className="plg-component-name">{item.title}</span>
              <span className="plg-component-status">{d.component.status}</span>
              {d.component.action && button(d.component.action, ' plg-btn-sm')}
            </div>
            {(kv.length > 0 || d.cloud?.signIn || d.body) && (
              <dl className="plg-kv-grid">
                {kv.map(([k, v]) => (
                  <Fragment key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </Fragment>
                ))}
                {d.cloud?.signIn && (
                  <>
                    <dt />
                    <dd>{button({ ...d.cloud.signIn, primary: false }, ' plg-btn-sm')}</dd>
                  </>
                )}
                {d.body && (
                  <>
                    <dt>{P.instructions}</dt>
                    <dd>
                      {given !== null || loaded.state === 'ok' ? (
                        <pre className="plg-detail-body">{given ?? loaded.text}</pre>
                      ) : (
                        <p
                          className="plg-hint"
                          role={loaded.state === 'error' ? 'alert' : 'status'}
                        >
                          {loaded.state === 'error' ? P.loadFailed : P.loading}
                        </p>
                      )}
                    </dd>
                  </>
                )}
              </dl>
            )}
          </div>
        </div>

        <aside className="plg-meta-rail" aria-label={tag}>
          <section className="plg-rail-section">
            <h3 className="plg-rail-label">{P.developer}</h3>
            <p className="plg-rail-value">
              {d.author}
              {d.verified && (
                <span className="plg-verified">
                  <VerifiedSeal label="" />
                  {P.verified}
                </span>
              )}
            </p>
          </section>
          <section className="plg-rail-section">
            <h3 className="plg-rail-label">{P.license}</h3>
            <p className="plg-rail-value" data-field="license">
              {d.license}
            </p>
          </section>
          {hasStats && (
            <section className="plg-rail-section">
              <h3 className="plg-rail-label">{P.popularity}</h3>
              <p className="plg-rail-value plg-rail-stats">
                <PluginStats item={item} P={P} />
              </p>
            </section>
          )}
          <section className="plg-rail-section">
            <h3 className="plg-rail-label">{P.safety}</h3>
            <p className="plg-rail-value">{d.safety}</p>
          </section>
          {d.link && (
            <section className="plg-rail-section">
              <h3 className="plg-rail-label">{P.learnMore}</h3>
              <a
                className="plg-rail-link"
                href={d.link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.preventDefault()
                  openLink(d.link!.url)
                }}
              >
                {d.link.label} ↗
              </a>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
