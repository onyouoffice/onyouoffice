/**
 * One http loopback origin a source build may connect to, so the client can be
 * tried against a disposable local server. It is compiled in from
 * ONYOU_MCP_TEST_ORIGIN at build time (empty in every release build, see
 * electron.vite.config.ts) and ignored by a packaged app as well.
 */
declare const __ONYOU_MCP_TEST_ORIGIN__: string

export function parseTestOrigin(raw: string, packaged: boolean): string | undefined {
  if (packaged || !raw) return undefined
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port
      ? url.origin
      : undefined
  } catch {
    return undefined
  }
}

export function connectionTestOrigin(packaged: boolean): string | undefined {
  return parseTestOrigin(
    typeof __ONYOU_MCP_TEST_ORIGIN__ === 'string' ? __ONYOU_MCP_TEST_ORIGIN__ : '',
    packaged,
  )
}
