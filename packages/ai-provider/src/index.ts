export type {
  AiCustomCompat,
  AiCustomEndpoint,
  AiCustomModelProfile,
  AiCustomProfile,
  AiCustomProtocol,
  AiChatRequest,
  AiChatResponse,
  AiMediaProviderConfig,
  AiMediaProviderId,
  AiMediaProviderMeta,
  AiMediaSettings,
  AiAnalysisProtocol,
  AiImageProtocol,
  AiSearchProviderId,
  AiSearchProviderMeta,
  AiSearchSettings,
  CodexModelCatalog,
  AiProviderConfig,
  AiProviderId,
  AiProviderMeta,
  AiSettings,
  AiStreamChunk,
  AiStreamRequest,
  AiTokenUsage,
  GenSparkAccountStatus,
  LegacyAiSettings,
} from './types'
export {
  AI_PROVIDERS,
  DEFAULT_MAX_OUTPUT_TOKENS,
  GENSPARK_LLM_BASE_URLS,
  MAX_MAX_OUTPUT_TOKENS,
  MIN_MAX_OUTPUT_TOKENS,
  activeProvider,
  PROVIDER_SELECTION_NEEDED_ERROR,
  providerSelectionNeeded,
  withProviderPicked,
  clampMaxOutputTokens,
  cloudToolsEnabled,
  defaultAiSettings,
  maxOutputTokensOf,
  providerNeedsApiKey,
  providerUsesCli,
  usesGenspark,
  resolveAiSettings,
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
export { resolveProfileCredential } from './credential-env'
export type { EnvLookup } from './credential-env'
export {
  AI_MEDIA_PROVIDERS,
  GEMINI_MEDIA_BASE_URL,
  OPENAI_IMAGES_BASE_URL,
  activeMediaConfig,
  activeMediaProvider,
  defaultAiMediaSettings,
  getMediaProviderMeta,
  imageGenerationAvailable,
  mediaAnalysisAvailable,
  mediaConfigUsable,
  providerHasCapability,
  resolveAiMediaSettings,
  videoAnalysisAvailable,
} from './media'
export type { MediaCapability } from './media'
export {
  AI_SEARCH_PROVIDERS,
  activeSearchProvider,
  defaultAiSearchSettings,
  resolveAiSearchSettings,
} from './search-settings'
export {
  analyzeMediaWithProvider,
  generateImageWithProvider,
  sniffImageMime,
  testMediaProvider,
} from './media-protocols'
export type {
  AnalyzeMediaInput,
  ByokMediaProviderId,
  GenerateImageInput,
  MediaBlob,
} from './media-protocols'
export {
  AI_PROVIDER_ADAPTERS,
  getProviderAdapter,
  modelLacksVision,
  normalizeBaseUrl,
} from './registry'
export type {
  AiProtocol,
  ProviderAdapter,
  ProviderCapabilities,
  ResolvedEndpoint,
} from './registry'
export {
  mergeStoredAiSettings,
  sanitizeAiSettings,
  sanitizeCliPath,
  validCliPath,
} from './ai-settings-guard'
export {
  isThinkingEffort,
  resolveThinkingEffort,
  thinkingShapeFor,
  THINKING_LEVELS,
  type ThinkingEffort,
  type ThinkingShape,
} from './thinking-effort'
export { chatForProvider } from './chat'
export { ANTIGRAVITY_TERMS_NOTICE } from './antigravity/terms'
export { AntigravityError, isAntigravityError } from './antigravity/errors'
export type { AntigravityErrorCode } from './antigravity/errors'
export { setAiUserAgent, setGskAppId, setRescueFetch } from './fetch'

export { isAiNetworkError } from './network-error'
export { freeModelLimitOf, isAiOverloadedError, type FreeModelLimit } from './overload-error'
export { freeModelLimitText } from './free-limit-text'
export { isAiRegionBlockedError } from './region-error'
export { parseOutputCapRejection } from './output-cap'
export { AiCreditsError, sseLines, streamForProvider, streamOpenAiCompatible } from './stream'
export {
  isOnyouModel,
  ONYOU_AI_ENABLED,
  ONYOU_DEFAULT_MODEL,
  ONYOU_LISTED_MODELS,
  ONYOU_MODELS,
  onyouTierFor,
  OnyouNoticeError,
  OnyouRelayRejectedError,
  setOnyouRelayStream,
  type OnyouListedModel,
  type OnyouModel,
  type OnyouRelayStream,
} from './onyou'
export type { StreamCallbacks } from './stream'
export {
  AI_CHAT_RESPONSE_TIMEOUT_MS,
  AI_CONNECT_TIMEOUT_MS,
  AI_IDLE_TIMEOUT_MS,
  AiTimeoutError,
  createStreamWatchdog,
} from './watchdog'
export type { StreamWatchdog } from './watchdog'
export { modelDisplayName, modelDisplayNames, OPENROUTER_AUTO_MODEL } from './model-names'
