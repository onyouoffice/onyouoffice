/**
 * Home › Plugins: open-source catalogs. A curated list of MIT / Apache-2.0
 * SKILL.md packages that install into the app's own skills folder, and remote
 * (HTTPS) connectors that are added through the connection hub
 * (connections-api.ts). Types only: fetching, validation and storage are
 * main-process code.
 */

export const OSS_CATALOG_CHANNELS = {
  listSkills: 'onyou:oss-catalog:list-skills',
  installSkill: 'onyou:oss-catalog:install-skill',
  listConnectors: 'onyou:oss-catalog:list-connectors',
  forgetConnector: 'onyou:oss-catalog:forget-connector',
  previewSkill: 'onyou:oss-catalog:preview-skill',
} as const

export interface OssCatalogSkill {
  id: string
  /** the folder under `<userData>/skills/` it installs into */
  installName: string
  title: string
  description: string
  repo: 'vercel-labs/agent-skills' | 'openai/skills'
  license: 'MIT' | 'Apache-2.0'
  category: string
  /** GitHub stars of the source repository */
  stars: number
  /** installs counted by skills.sh */
  downloads: number
  installed: boolean
}

export interface OssMcpConnector {
  /** the server's name in the MCP Registry, e.g. `com.example/docs` */
  id: string
  name: string
  title: string
  description: string
  version: string
  websiteUrl?: string
  transportType: 'streamable-http' | 'sse'
  remoteUrl: string
  /** curated connectors only: GitHub stars of the server's repository */
  stars?: number
  /** curated connectors only: monthly npm downloads of the server package */
  downloads?: number
  license?: string
  repo?: string
  /** its address was saved by 0.9.7 or earlier, which never connected to it */
  saved: boolean
}

export type OssCatalogResult<T = object> = ({ ok: true } & T) | { ok: false; message: string }

export interface OssCatalogApi {
  listSkills(): Promise<OssCatalogSkill[]>
  installSkill(id: string): Promise<OssCatalogResult<{ installName: string }>>
  /** what earlier versions saved, then the curated connectors not among them */
  listConnectors(): Promise<OssMcpConnector[]>
  /** drop an address an earlier version saved */
  forgetConnector(id: string): Promise<OssCatalogResult>
  /** a curated skill's SKILL.md body (frontmatter removed), installed or not */
  previewSkill(id: string): Promise<OssCatalogResult<{ body: string }>>
}
