/** Browser-safe settings surface. Keep Node-backed transports out of renderer bundles. */
export type {
  AiCustomCompat,
  AiCustomEndpoint,
  AiCustomModelProfile,
  AiCustomProfile,
  AiCustomProtocol,
  AiProviderConfig,
  AiProviderId,
  AiProviderMeta,
  AiSettings,
  CodexModelCatalog,
} from './types'
export {
  AI_PROVIDERS,
  activeProvider,
  chatProviderConfigured,
  cloudToolsEnabled,
  DEFAULT_MAX_OUTPUT_TOKENS,
  MAX_MAX_OUTPUT_TOKENS,
  MIN_MAX_OUTPUT_TOKENS,
  clampMaxOutputTokens,
  providerNeedsApiKey,
  providerUsesCli,
  usesGenspark,
} from './providers'
export {
  activeCustomEndpoint,
  customEndpointLabel,
  newCustomEndpointId,
  removeCustomEndpoint,
  resolveCustomEndpoints,
  selectCustomEndpoint,
  upsertCustomEndpoint,
} from './custom-endpoints'
export {
  AI_CUSTOM_PROTOCOLS,
  declaredModelProfile,
  normalizeCustomProfile,
  resolveCustomProfile,
} from './custom-profile'
export type { ResolvedCustomProfile } from './custom-profile'
export { endpointSupportsVision, getProviderAdapter, modelLacksVision } from './registry'
export { thinkingShapeFor, type ThinkingEffort, type ThinkingShape } from './thinking-effort'
export { AI_MEDIA_PROVIDERS, imageGenerationAvailable, mediaAnalysisAvailable } from './media'
export { AI_SEARCH_PROVIDERS } from './search-settings'
export { freeModelIds, isFreeModel, pickFreeModel } from './free-models'
export {
  LOCAL_AI_KINDS,
  LOCAL_AI_SERVERS,
  localBaseUrl,
  localEndpointKind,
  withLocalAiEndpoint,
  type LocalAiDetection,
  type LocalAiKind,
  type LocalAiServer,
} from './local-presets'

export {
  isOnyouModel,
  ONYOU_AI_ENABLED,
  ONYOU_DEFAULT_MODEL,
  ONYOU_LISTED_MODELS,
  ONYOU_MODELS,
  onyouTierFor,
} from './onyou'
export {
  CLAUDE_PLAN_DEFAULT_MODEL,
  CLAUDE_PLAN_MODELS,
  modelDisplayName,
  modelDisplayNames,
  OPENROUTER_AUTO_MODEL,
} from './model-names'
