/**
 * Google Antigravity (`agy acp`) provider core: CLI discovery and isolated
 * launch, a bounded ACP JSON-RPC client, the zero-model-call status probe and
 * the interactive-only chat runner. Main process only (spawns processes).
 */
export {
  AGY_MIN_VERSION,
  ANTIGRAVITY_BILLING_ENV_VARS,
  ANTIGRAVITY_ISOLATED_SETTINGS,
  ANTIGRAVITY_REVIEW_PERMISSION,
  antigravityChildEnv,
  antigravityLaunchArgs,
  antigravityLoginArgs,
  antigravityLogoutArgs,
  compareVersions,
  createIsolatedAgyDir,
  killProcessTree,
  killTrackedAgyProcesses,
  liveAgyProcessCount,
  locateAgy,
  mcpConfigPath,
  parseAgyVersion,
  resolveAgyCliPath,
  writeMcpConfig,
} from './cli'
export type { AgyInstallation, AgyResolutionOptions, IsolatedAgyDir, McpConfigServer } from './cli'
export { isAutoApproveMode, planModeLock } from './modes'
export type { ModeLockPlan } from './modes'
export { AntigravityError, isAntigravityError } from './errors'
export type { AntigravityErrorCode } from './errors'
export { ACP_PROTOCOL_VERSION, antigravityInitializeParams, startAgyProcess } from './launch'
export { PANEL_MCP_SERVER_NAME, panelToolNames, startPanelMcpBridge } from './mcp-bridge'
export type { McpToolOutcome, PanelMcpBridge } from './mcp-bridge'
export {
  CONSUMER_TIER_PATTERN,
  PROBE_CACHE_TTL_MS,
  classifyTier,
  clearAntigravityProbeCache,
  isAuthRequiredError,
  loginAntigravity,
  logoutAntigravity,
  parseAntigravityModels,
  probeAntigravity,
  readTierId,
  shutdownAntigravityProcesses,
} from './probe'
export type {
  AntigravityBilling,
  AntigravityEffortOption,
  AntigravityModel,
  AntigravityState,
  AntigravityStatus,
} from './probe'
export { AcpRpcClient, MAX_ACP_LINE_BYTES } from './rpc-client'
export type { AcpChildLike } from './rpc-client'
export { ANTIGRAVITY_TERMS_NOTICE } from './terms'
export {
  ANTIGRAVITY_TURN_TIMEOUT_MS,
  ToolCallGuard,
  verifiedPanelTool,
  assertInteractive,
  decidePermission,
  streamAntigravity,
} from './runner'
export type {
  AntigravityCallbacks,
  AntigravityImage,
  AntigravityTurnRequest,
  AntigravityTurnResult,
} from './runner'
