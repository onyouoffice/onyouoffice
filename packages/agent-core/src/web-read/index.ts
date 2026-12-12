/**
 * Renderer-safe entry of the web page reader: the read_url skill and its
 * types, no Node imports. The Node reader itself is in './node'.
 */
export {
  createReadUrlSkill,
  formatReadUrlOutput,
  READ_URL_INPUT_MAX_CHARS,
  READ_URL_TOOL,
  redactRedirectUrl,
} from './tool'
export type { ReadUrlPage, ReadUrlSkillDeps } from './tool'
export type { ReadUrlContentKind, ReadUrlErrorCode, ReadUrlResult } from './read-url'
