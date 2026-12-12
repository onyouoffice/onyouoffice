export {
  MESSAGE_TEXT_MAX_CHARS,
  ProjectStore,
  canonicalPathKey,
  readFileIdentity,
} from './store.js'
export type { FileIdentityReader, ProjectStoreOptions } from './store.js'
export type {
  ChatMessage,
  ChatMeta,
  ChatScope,
  ChatThreadState,
  FileIdentity,
  ProjectData,
  ProjectIndex,
  ProjectInfo,
  ProjectSummary,
  TimelineEntry,
  ToolActivity,
} from './types.js'
export type {
  AppendChatArgs,
  ChatStateArgs,
  LoadChatArgs,
  ProjectApi,
  RebindChatArgs,
  ResolveChatArgs,
  ResolveChatResult,
  SetChatStateArgs,
} from './ipc.js'
