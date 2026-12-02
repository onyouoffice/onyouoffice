// This distribution does not offer the upstream account, proxy, or telemetry.
export const UPSTREAM_CLOUD_ENABLED = false

export function isUpstreamCloudUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/\.$/, '')
    return /(?:^|\.)(?:genspark|genoffice)\.ai$/.test(host)
  } catch {
    return false
  }
}
