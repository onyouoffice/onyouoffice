import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { createVoiceBridge } from '@genoffice/ui/voice-bridge'
import { exposeOnyouAiBridge } from '@genoffice/ui/onyou-ai'
import type { IpcRendererEvent } from 'electron'
import {
  MEASUREMENT_UNIT_CHANNELS,
  isMeasurementUnit,
  isMeasurementUnitState,
} from '@genoffice/ui/measurement'
import {
  AI_MEDIA_PROVIDERS,
  AI_PROVIDERS,
  AI_SEARCH_PROVIDERS,
  getProviderAdapter,
} from '@genoffice/ai-provider/browser'
import type {
  AiSettings,
  CodexModelCatalog,
  LocalAiDetection,
} from '@genoffice/ai-provider/browser'
import { installDropOpenBridge } from '@genoffice/electron-utils/drop-open'
import { exposeOnyouProjectsBridge } from '@genoffice/electron-utils/onyou-projects-bridge'
import type { UpdateUiState } from '../shared/update-api'
import type { TemplateEntry } from '../shared/template'
import { normalizeAiPanelPrefs } from '@genoffice/ui/ai-panel-prefs'
import type {
  AccountLoginEvent,
  AccountStatus,
  CloudProjectsSnapshot,
  DefaultAppStatus,
  FolderListing,
  FolderRoot,
  MoveResult,
  AuthorNameSetting,
  HomeApi,
  RecentEntry,
  RecentPage,
  RenameResult,
  UiLanguage,
  FileSearchPage,
  FileSearchRerank,
  FileSearchSettings,
  OpenRouterSignInResult,
} from '../shared/home-api'
import type { ProjectApi } from '@genoffice/project-store'
import { HOME_CHANNELS } from '../shared/home-api'
import {
  SUBSCRIPTION_CHANNELS,
  type SubscriptionEvent,
  type SubscriptionProvider,
  type SubscriptionResult,
  type SubscriptionStatus,
} from '../shared/ai-subscription-api'
import { OPEN_DOCUMENTS_CHANNEL } from '../shared/initial-prompt-api'
import { DOCUMENT_WORK_CHANNELS, type WorkProgressMessage } from '../shared/document-work-api'
import { INTEGRATIONS_CHANNELS } from '../shared/integrations-api'
import { SKILLS_CHANNELS, type SkillsApi } from '../shared/skills-api'
import type {
  IntegrationsApi,
  IntegrationsStatus,
  LegacySweepResult,
  SkillInstallState,
} from '../shared/integrations-api'
import type { FoundSkill, RecommendedSkill } from '../shared/found-skill'
import type { TabsApi, TabSummary } from '../shared/tabs-api'
import { TABS_CHANNELS } from '../shared/tabs-api'
import type { SplitLayout } from '../shared/split-geometry'
import { exposeAgentPanelApi } from './agent-panel'
import { WEB_READ_CHANNELS, type WebReadApi, type WebReadResponse } from '../shared/web-read-api'
import { CLOUD_DRIVE_CHANNELS, type CloudDriveApi } from '../shared/cloud-drive-api'
import { OSS_CATALOG_CHANNELS, type OssCatalogApi } from '../shared/oss-catalog-api'
import { CONNECTIONS_CHANNELS, type ConnectionsApi } from '../shared/connections-api'

const UI_LANGUAGES: readonly UiLanguage[] = [
  'zh',
  'en',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
  'th',
  'id',
  'ru',
  'ar',
  'pt',
  'it',
  'pl',
  'cs',
  'nl',
  'ms',
  'he',
  'hi',
  'zh-TW',
  'vi',
  'tr',
  'hu',
]

function isUiLanguage(value: unknown): value is UiLanguage {
  return UI_LANGUAGES.includes(value as UiLanguage)
}

const EMPTY_PAGE: RecentPage = { entries: [], total: 0, totalAll: 0 }

function asRecentPage(result: unknown): RecentPage {
  if (result && typeof result === 'object' && Array.isArray((result as RecentPage).entries)) {
    return result as RecentPage
  }
  return EMPTY_PAGE
}

const EMPTY_SEARCH: FileSearchPage = {
  hits: [],
  total: 0,
  index: { indexed: 0, pending: 0, scanning: false },
}

function asSearchPage(result: unknown): FileSearchPage {
  if (result && typeof result === 'object' && Array.isArray((result as FileSearchPage).hits)) {
    return result as FileSearchPage
  }
  return EMPTY_SEARCH
}

function normalizeDefaultAppStatus(result: unknown): DefaultAppStatus {
  const r = (result ?? {}) as Partial<DefaultAppStatus>
  const state = r.state
  return {
    state: state === 'default' || state === 'other' || state === 'unknown' ? state : 'unsupported',
    others: Array.isArray(r.others) ? r.others.filter((x) => typeof x === 'string') : [],
    manualOnly: r.manualOnly === true,
  }
}

function normalizeAuthorNameSetting(result: unknown): AuthorNameSetting {
  const r = (result ?? {}) as Partial<AuthorNameSetting>
  return {
    value: typeof r.value === 'string' ? r.value : '',
    fallback: typeof r.fallback === 'string' ? r.fallback : '',
  }
}

// a Settings request (menu click, Cmd+,) can land before Home has subscribed
type OpenSettingsTarget = { section: string; subscription?: SubscriptionProvider }
const pendingOpenSettings: OpenSettingsTarget[] = []
ipcRenderer.on(HOME_CHANNELS.openSettings, (_event, target: OpenSettingsTarget) => {
  if (ipcRenderer.listenerCount(HOME_CHANNELS.openSettings) === 1) pendingOpenSettings.push(target)
})

const homeApi: HomeApi = {
  homeHeadlineIndex: Number(
    process.argv.find((arg) => arg.startsWith('--home-headline='))?.split('=')[1] ?? 0,
  ),
  async recents(query) {
    return asRecentPage(await ipcRenderer.invoke(HOME_CHANNELS.recents, query))
  },
  async searchFiles(query) {
    return asSearchPage(await ipcRenderer.invoke(HOME_CHANNELS.searchFiles, query))
  },
  async rerankSearch(query) {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.rerankSearch, query)
    return result && typeof result === 'object' && Array.isArray((result as FileSearchRerank).order)
      ? (result as FileSearchRerank)
      : null
  },
  async getFileSearchSettings() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.getFileSearchSettings)) as FileSearchSettings
  },
  async setFileSearchSettings(patch) {
    return (await ipcRenderer.invoke(
      HOME_CHANNELS.setFileSearchSettings,
      patch,
    )) as FileSearchSettings
  },
  async testFileSearchRerank(input) {
    const raw = ((await ipcRenderer.invoke(HOME_CHANNELS.testFileSearchRerank, input)) ?? {}) as {
      ok?: unknown
      error?: unknown
    }
    return raw.ok === true
      ? { ok: true }
      : { ok: false, error: typeof raw.error === 'string' ? raw.error : 'Connection failed' }
  },
  async starred(query) {
    return asRecentPage(await ipcRenderer.invoke(HOME_CHANNELS.starred, query))
  },
  async starredGroups() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.starredGroups)
    return Array.isArray(result) ? result.filter((g): g is string => typeof g === 'string') : []
  },
  async setStarredGroup(paths, group) {
    await ipcRenderer.invoke(HOME_CHANNELS.setStarredGroup, paths, group)
  },
  async statPaths(paths) {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.statPaths, paths)
    return Array.isArray(result) ? (result as RecentEntry[]) : []
  },
  async toggleStar(path) {
    if (typeof path !== 'string' || !path) throw new Error('Invalid path.')
    await ipcRenderer.invoke(HOME_CHANNELS.toggleStar, path)
  },
  async openHelp() {
    await ipcRenderer.invoke(HOME_CHANNELS.openHelp)
  },
  // knowledge-base ask panel (handlers live in the shell main, same process
  // that owns the index and the shared ai:stream registration)
  async kbList() {
    return ipcRenderer.invoke('kb:list')
  },
  async skillsList() {
    return ipcRenderer.invoke('ai:skills-list')
  },
  async skillText(name) {
    return ipcRenderer.invoke('ai:skill-text', name)
  },
  async openSkillsSettings() {
    await ipcRenderer.invoke('ai:open-skills-settings')
  },
  async kbSearch(query) {
    return ipcRenderer.invoke('kb:search', query)
  },
  async kbRead(path, offset) {
    return ipcRenderer.invoke('kb:read', { path, offset })
  },
  async kbGrantMention(path) {
    return ipcRenderer.invoke('kb:grant-mention', path)
  },
  async kbCreateDocument(request) {
    return ipcRenderer.invoke('kb:create-document', request)
  },
  async kbCliContext(sessionId) {
    return ipcRenderer.invoke('kb:cli-context', sessionId)
  },
  async kbRunCli(sessionId, request) {
    return ipcRenderer.invoke('kb:run-cli', { sessionId, ...request })
  },
  async pickAttachments() {
    return ipcRenderer.invoke('files:pick')
  },
  async addAttachmentPaths(paths) {
    return ipcRenderer.invoke('files:add', paths)
  },
  async addPastedImage(data, ext) {
    return ipcRenderer.invoke('files:add-pasted-image', data, ext)
  },
  async readAttachment(path, offset, maxChars) {
    return ipcRenderer.invoke('files:read', path, offset, maxChars)
  },
  async readAttachmentImage(path) {
    return ipcRenderer.invoke('files:read-image', path)
  },
  async aiGetSettings() {
    return ipcRenderer.invoke('ai:get-settings')
  },
  async aiStream(request) {
    await ipcRenderer.invoke('ai:stream', request)
  },
  async aiStreamCancel(requestId) {
    await ipcRenderer.invoke('ai:stream-cancel', requestId)
  },
  onAiStream(handler) {
    const listener = (_event: Electron.IpcRendererEvent, chunk: unknown) => handler(chunk as never)
    ipcRenderer.on('ai:stream-chunk', listener)
    return () => ipcRenderer.removeListener('ai:stream-chunk', listener)
  },
  async aiGskStatus() {
    return ipcRenderer.invoke('ai:gsk-status')
  },
  async openPath(path, chatId, opts) {
    if (typeof path !== 'string' || !path) throw new Error('Invalid path.')
    const cleanOpts =
      opts && typeof opts.page === 'number' && Number.isSafeInteger(opts.page) && opts.page >= 1
        ? { page: opts.page }
        : undefined
    await ipcRenderer.invoke(HOME_CHANNELS.openPath, path, chatId, cleanOpts)
  },
  async browse() {
    await ipcRenderer.invoke(HOME_CHANNELS.browse)
  },
  async newDoc(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newDoc, opts)
  },
  async newSheet(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newSheet, opts)
  },
  async newSlide(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newSlide, opts)
  },
  async newMarkdown(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newMarkdown, opts)
  },
  async newWhiteboard(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newWhiteboard, opts)
  },
  async newHtml(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newHtml, opts)
  },
  async newPdf(opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newPdf, opts)
  },
  async openDocuments(request, chatId, mode) {
    const result: unknown = await ipcRenderer.invoke(OPEN_DOCUMENTS_CHANNEL, request, chatId, mode)
    const r = (result ?? {}) as { opened?: unknown; split?: unknown; failedIndices?: unknown }
    if (
      typeof r.opened !== 'number' ||
      !Number.isInteger(r.opened) ||
      r.opened < 0 ||
      r.opened > request.documents.length
    )
      throw new Error('Invalid open result')
    const indices = r.failedIndices
    const prepared = (result as { prepared?: unknown }).prepared
    if (
      mode === 'prepare' &&
      (!Array.isArray(prepared) ||
        prepared.length !== request.documents.length ||
        !prepared.every((id) => id === null || (typeof id === 'string' && id.length > 0)) ||
        prepared.filter(Boolean).length !== r.opened ||
        new Set(prepared.filter(Boolean)).size !== r.opened)
    )
      throw new Error('Invalid prepared tabs')
    return {
      opened: r.opened,
      ...(mode === 'prepare' && Array.isArray(prepared) ? { prepared } : {}),
      split: r.split === true,
      ...(Array.isArray(indices) &&
      indices.every((i) => Number.isInteger(i) && i >= 0 && i < request.documents.length) &&
      new Set(indices).size === indices.length &&
      indices.length === request.documents.length - r.opened
        ? { failedIndices: indices }
        : {}),
    }
  },
  async workList(mode) {
    const result: unknown = await ipcRenderer.invoke(DOCUMENT_WORK_CHANNELS.list, mode)
    return Array.isArray(result) ? result : []
  },
  async workRead(request) {
    const result: unknown = await ipcRenderer.invoke(DOCUMENT_WORK_CHANNELS.read, request)
    const r = (result ?? {}) as { text?: unknown; truncated?: unknown }
    return { text: typeof r.text === 'string' ? r.text : '', truncated: r.truncated === true }
  },
  async workAsk(request) {
    const result: unknown = await ipcRenderer.invoke(DOCUMENT_WORK_CHANNELS.ask, request)
    return Array.isArray(result) ? result : []
  },
  workCancel(callId) {
    ipcRenderer.send(DOCUMENT_WORK_CHANNELS.cancel, callId)
  },
  onWorkProgress(handler) {
    const listener = (_event: IpcRendererEvent, message: unknown): void => {
      const m = (message ?? {}) as { callId?: unknown; progress?: unknown }
      if (typeof m.callId === 'string' && m.progress && typeof m.progress === 'object') {
        handler(m as WorkProgressMessage)
      }
    }
    ipcRenderer.on(DOCUMENT_WORK_CHANNELS.progress, listener)
    return () => ipcRenderer.removeListener(DOCUMENT_WORK_CHANNELS.progress, listener)
  },
  async workRename(request) {
    const result: unknown = await ipcRenderer.invoke(DOCUMENT_WORK_CHANNELS.rename, request)
    const r = (result ?? {}) as Record<string, unknown>
    const text = (key: string) => (typeof r[key] === 'string' ? (r[key] as string) : undefined)
    return {
      id: text('id') ?? request.id,
      ok: r.ok === true,
      ...(text('name') ? { name: text('name') } : {}),
      ...(text('path') ? { path: text('path') } : {}),
      ...(r.saved === true ? { saved: true } : {}),
      ...(typeof r.adopted === 'boolean' ? { adopted: r.adopted } : {}),
      ...(text('error') ? { error: text('error') } : {}),
    }
  },
  async newWithPrompt(kind, prompt, opts) {
    const result: unknown = await ipcRenderer.invoke(
      HOME_CHANNELS.newWithPrompt,
      kind,
      prompt,
      opts,
    )
    return { ok: (result as { ok?: unknown } | null)?.ok === true }
  },
  async grantInternalDrop(paths) {
    const granted: unknown = await ipcRenderer.invoke(HOME_CHANNELS.grantInternalDrop, paths)
    return Array.isArray(granted) ? granted.filter((p): p is string => typeof p === 'string') : []
  },
  async aiChat(request) {
    const result: unknown = await ipcRenderer.invoke('ai:chat', request)
    const raw = (result ?? {}) as { ok?: unknown; content?: unknown; error?: unknown }
    return {
      ok: raw.ok === true,
      ...(typeof raw.content === 'string' ? { content: raw.content } : {}),
      ...(typeof raw.error === 'string' ? { error: raw.error } : {}),
    }
  },
  async listTemplates() {
    return ((await ipcRenderer.invoke(HOME_CHANNELS.listTemplates)) ?? []) as TemplateEntry[]
  },
  async newFromTemplate(id, opts) {
    await ipcRenderer.invoke(HOME_CHANNELS.newFromTemplate, id, opts)
  },
  async removeRecent(paths) {
    await ipcRenderer.invoke(HOME_CHANNELS.removeRecent, paths)
  },
  async unstarPaths(paths) {
    await ipcRenderer.invoke(HOME_CHANNELS.unstarPaths, paths)
  },
  async starFolderFiles(dir) {
    const count: unknown = await ipcRenderer.invoke(HOME_CHANNELS.starFolderFiles, dir)
    return typeof count === 'number' ? count : 0
  },
  async revealPath(path) {
    if (typeof path !== 'string' || !path) throw new Error('Invalid path.')
    await ipcRenderer.invoke(HOME_CHANNELS.revealPath, path)
  },
  async renameFile(path, newName) {
    if (typeof path !== 'string' || !path) throw new Error('Invalid path.')
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.renameFile, path, newName)
    return (result ?? { ok: false, error: 'Rename failed' }) as RenameResult
  },
  async duplicateFile(path) {
    if (typeof path !== 'string' || !path) throw new Error('Invalid path.')
    await ipcRenderer.invoke(HOME_CHANNELS.duplicateFile, path)
  },
  async deleteFiles(paths) {
    await ipcRenderer.invoke(HOME_CHANNELS.deleteFiles, paths)
  },
  async folderRoots() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.folderRoots)) as FolderRoot[]
  },
  async addFolderRoot() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.addFolderRoot)) as FolderRoot | null
  },
  async dropFolderRoots(paths) {
    return (await ipcRenderer.invoke(HOME_CHANNELS.dropFolderRoots, paths)) as FolderRoot[]
  },
  async removeFolderRoot(path) {
    await ipcRenderer.invoke(HOME_CHANNELS.removeFolderRoot, path)
  },
  pathForFile(file) {
    return webUtils.getPathForFile(file)
  },
  async listFolder(dir) {
    return (await ipcRenderer.invoke(HOME_CHANNELS.listFolder, dir)) as FolderListing
  },
  async createFolder(parent, name) {
    return (await ipcRenderer.invoke(HOME_CHANNELS.createFolder, parent, name)) as RenameResult
  },
  async renameFolder(dir, newName) {
    return (await ipcRenderer.invoke(HOME_CHANNELS.renameFolder, dir, newName)) as RenameResult
  },
  async movePaths(paths, targetDir, onConflict) {
    return (await ipcRenderer.invoke(
      HOME_CHANNELS.movePaths,
      paths,
      targetDir,
      onConflict,
    )) as MoveResult
  },
  async deleteFolder(dir) {
    await ipcRenderer.invoke(HOME_CHANNELS.deleteFolder, dir)
  },
  onFolderChanged(handler) {
    const listener = (_event: IpcRendererEvent, dirs: unknown) => {
      if (Array.isArray(dirs)) handler(dirs.filter((d): d is string => typeof d === 'string'))
    }
    ipcRenderer.on(HOME_CHANNELS.folderChanged, listener)
    return () => ipcRenderer.removeListener(HOME_CHANNELS.folderChanged, listener)
  },
  async openTrash() {
    await ipcRenderer.invoke(HOME_CHANNELS.openTrash)
  },
  async getLanguage() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getLanguage)
    return isUiLanguage(result) ? result : 'zh'
  },
  async setLanguage(lang) {
    if (!isUiLanguage(lang)) throw new Error('Invalid language.')
    await ipcRenderer.invoke(HOME_CHANNELS.setLanguage, lang)
  },
  async getUpdateChannel() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getUpdateChannel)
    return result === 'beta' ? 'beta' : 'stable'
  },
  async setUpdateChannel(channel) {
    // validated inline: a runtime import from ../shared/update-api would be
    // shared with the update.ts preload entry and get split into a chunk,
    // which sandboxed preload scripts cannot load (window.aiOffice would
    // silently disappear). Preload entries must stay single-file bundles.
    if (channel !== 'stable' && channel !== 'beta') throw new Error('Invalid update channel.')
    await ipcRenderer.invoke(HOME_CHANNELS.setUpdateChannel, channel)
  },
  async isStoreInstall() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.isStoreInstall)) === true
  },
  async getAutoUpdateCheck() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getAutoUpdateCheck)
    return result !== false
  },
  async setAutoUpdateCheck(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid update check setting.')
    await ipcRenderer.invoke(HOME_CHANNELS.setAutoUpdateCheck, on)
  },
  async getSilentInstallUpdate() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getSilentInstallUpdate)
    return result === true
  },
  async setSilentInstallUpdate(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid silent install setting.')
    await ipcRenderer.invoke(HOME_CHANNELS.setSilentInstallUpdate, on)
  },
  async accountStatus() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.accountStatus)
    return (result ?? { loggedIn: false }) as AccountStatus
  },
  async accountLogin() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.accountLogin)
    return result === true
  },
  onOpenSettings(handler) {
    const listener = (_event: IpcRendererEvent, target: OpenSettingsTarget) => handler(target)
    ipcRenderer.on(HOME_CHANNELS.openSettings, listener)
    for (const target of pendingOpenSettings.splice(0)) handler(target)
    return () => ipcRenderer.removeListener(HOME_CHANNELS.openSettings, listener)
  },
  onAccountLogin(handler) {
    const listener = (_event: IpcRendererEvent, ev: AccountLoginEvent) => handler(ev)
    ipcRenderer.on(HOME_CHANNELS.accountLoginEvent, listener)
    return () => ipcRenderer.removeListener(HOME_CHANNELS.accountLoginEvent, listener)
  },
  async openLoginUrl() {
    await ipcRenderer.invoke(HOME_CHANNELS.accountLoginOpenUrl)
  },
  async accountLogout() {
    await ipcRenderer.invoke(HOME_CHANNELS.accountLogout)
  },
  async getAppVersion() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getAppVersion)
    return typeof result === 'string' ? result : ''
  },
  async getUpdateState() {
    const result: unknown = await ipcRenderer.invoke('update:get-state')
    return (result as UpdateUiState | null) ?? null
  },
  async openUpdateDialog() {
    const result: unknown = await ipcRenderer.invoke('update:open-for-update')
    return result === true
  },
  onUpdateStateChanged(handler: (state: UpdateUiState | null) => void) {
    const listener = (_e: IpcRendererEvent, state: UpdateUiState | null) => handler(state)
    ipcRenderer.on('update:state-changed', listener)
    return () => ipcRenderer.removeListener('update:state-changed', listener)
  },
  async onboardingSeen() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.onboardingSeen)
    return result === true
  },
  async setOnboardingSeen() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.setOnboardingSeen)
    return result === true
  },
  async getTheme() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getTheme)
    return result === 'dark' || result === 'light' ? result : 'system'
  },
  async setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark' && theme !== 'system')
      throw new Error('Invalid theme.')
    await ipcRenderer.invoke(HOME_CHANNELS.setTheme, theme)
  },
  async getDocumentTheme() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getDocumentTheme)
    return result === 'dark' || result === 'light' ? result : 'follow'
  },
  async setDocumentTheme(theme) {
    if (theme !== 'light' && theme !== 'dark' && theme !== 'follow')
      throw new Error('Invalid document theme.')
    await ipcRenderer.invoke(HOME_CHANNELS.setDocumentTheme, theme)
  },
  async getMeasurementUnit() {
    const result: unknown = await ipcRenderer.invoke(MEASUREMENT_UNIT_CHANNELS.get)
    if (!isMeasurementUnitState(result)) throw new Error('Invalid measurement unit state.')
    return result
  },
  async setMeasurementUnit(unit) {
    if (unit !== null && !isMeasurementUnit(unit)) throw new Error('Invalid measurement unit.')
    const result: unknown = await ipcRenderer.invoke(MEASUREMENT_UNIT_CHANNELS.set, unit)
    if (!isMeasurementUnitState(result)) throw new Error('Invalid measurement unit state.')
    return result
  },
  async getAutoSaveDefault() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getAutoSaveDefault)
    const r = result as { on?: unknown; updatedAt?: unknown } | null
    return {
      on: r?.on === true,
      updatedAt: typeof r?.updatedAt === 'number' ? r.updatedAt : 0,
    }
  },
  async getCsvImportLimit() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getCsvImportLimit)
    return typeof result === 'number' ? result : 0
  },
  async setCsvImportLimit(mb) {
    if (typeof mb !== 'number' || !Number.isInteger(mb))
      throw new Error('Invalid CSV import limit.')
    await ipcRenderer.invoke(HOME_CHANNELS.setCsvImportLimit, mb)
  },
  async getTabSleepEnabled() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getTabSleepEnabled)
    return result !== false
  },
  async setTabSleepEnabled(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid tab sleep setting.')
    await ipcRenderer.invoke(HOME_CHANNELS.setTabSleepEnabled, on)
  },
  async getStayOnHome() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.getStayOnHome)) === true
  },
  async setStayOnHome(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid stay-on-Home setting.')
    await ipcRenderer.invoke(HOME_CHANNELS.setStayOnHome, on)
  },
  async getRestoreLastSession() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getRestoreLastSession)
    return result === true
  },
  async setRestoreLastSession(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid restore session setting.')
    await ipcRenderer.invoke(HOME_CHANNELS.setRestoreLastSession, on)
  },
  async getExcludedFolders() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getExcludedFolders)
    return Array.isArray(result) ? (result as string[]) : []
  },
  async setExcludedFolders(paths) {
    if (!Array.isArray(paths)) throw new Error('Invalid excluded folders list.')
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.setExcludedFolders, paths)
    return Array.isArray(result) ? (result as string[]) : []
  },
  async pickExcludedFolder() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.pickExcludedFolder)
    return typeof result === 'string' ? result : null
  },
  async setAutoSaveDefault(on) {
    if (typeof on !== 'boolean') throw new Error('Invalid AutoSave default.')
    await ipcRenderer.invoke(HOME_CHANNELS.setAutoSaveDefault, on)
  },
  async getMcpStatus() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getMcpStatus)
    const r = result as {
      running?: unknown
      enabled?: unknown
      port?: unknown
      background?: unknown
      logging?: unknown
      url?: unknown
      capabilities?: unknown
      error?: unknown
    } | null
    return {
      running: r?.running === true,
      enabled: r?.enabled === true,
      port: typeof r?.port === 'number' ? r.port : 3093,
      background: r?.background === true,
      logging: r?.logging === true,
      url: typeof r?.url === 'string' ? r.url : null,
      capabilities: Array.isArray(r?.capabilities)
        ? r.capabilities.filter((c): c is string => typeof c === 'string')
        : ['docs'],
      ...(typeof r?.error === 'string' ? { error: r.error } : {}),
    }
  },
  async setMcpSettings(patch: {
    enabled?: boolean
    port?: number
    background?: boolean
    logging?: boolean
  }) {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.setMcpSettings, patch)
    const r = result as {
      running?: unknown
      enabled?: unknown
      port?: unknown
      background?: unknown
      logging?: unknown
      url?: unknown
      capabilities?: unknown
      error?: unknown
    } | null
    return {
      running: r?.running === true,
      enabled: r?.enabled === true,
      port: typeof r?.port === 'number' ? r.port : 3093,
      background: r?.background === true,
      logging: r?.logging === true,
      url: typeof r?.url === 'string' ? r.url : null,
      capabilities: Array.isArray(r?.capabilities)
        ? r.capabilities.filter((c): c is string => typeof c === 'string')
        : ['docs'],
      ...(typeof r?.error === 'string' ? { error: r.error } : {}),
    }
  },
  async getMcpLogs() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getMcpLogs)
    return Array.isArray(result) ? result.filter((l): l is string => typeof l === 'string') : []
  },
  async clearMcpLogs() {
    await ipcRenderer.invoke(HOME_CHANNELS.clearMcpLogs)
  },
  async openMcpLogFile() {
    await ipcRenderer.invoke(HOME_CHANNELS.openMcpLogFile)
  },
  async getAnalyticsEnabled() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getAnalyticsEnabled)
    return result !== false
  },
  async setAnalyticsEnabled(enabled) {
    if (typeof enabled !== 'boolean') throw new Error('Invalid analytics consent.')
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.setAnalyticsEnabled, enabled)
    return result === true
  },
  async getCrashReports() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getCrashReports)
    const r = result && typeof result === 'object' ? (result as Record<string, unknown>) : {}
    return { available: r.available === true, enabled: r.enabled === true }
  },
  async setCrashReportsEnabled(enabled) {
    if (typeof enabled !== 'boolean') throw new Error('Invalid crash report consent.')
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.setCrashReportsEnabled, enabled)
    return result === true
  },
  reportRendererError(error) {
    const pick = (v: unknown) => (typeof v === 'string' ? v.slice(0, 16_000) : undefined)
    ipcRenderer.send(HOME_CHANNELS.reportRendererError, {
      name: pick(error?.name),
      message: pick(error?.message),
      stack: pick(error?.stack),
    })
  },
  async openAiModelSettings() {
    await ipcRenderer.invoke('ai:open-model-settings')
  },
  async getLegacyImportPrompt() {
    return (await ipcRenderer.invoke(HOME_CHANNELS.getLegacyImportPrompt)) !== false
  },
  async setLegacyImportPrompt(prompt) {
    return (await ipcRenderer.invoke(HOME_CHANNELS.setLegacyImportPrompt, prompt)) !== false
  },
  getPdfDefaultZoom: () => ipcRenderer.invoke(HOME_CHANNELS.getPdfDefaultZoom),
  setPdfDefaultZoom: (zoom) => ipcRenderer.invoke(HOME_CHANNELS.setPdfDefaultZoom, zoom),
  async getAuthorName() {
    return normalizeAuthorNameSetting(await ipcRenderer.invoke(HOME_CHANNELS.getAuthorName))
  },
  async setAuthorName(value) {
    return normalizeAuthorNameSetting(await ipcRenderer.invoke(HOME_CHANNELS.setAuthorName, value))
  },
  async getAiPanelPrefs() {
    return normalizeAiPanelPrefs(await ipcRenderer.invoke(HOME_CHANNELS.getAiPanelPrefs))
  },
  async setAiPanelPrefs(patch) {
    return normalizeAiPanelPrefs(await ipcRenderer.invoke(HOME_CHANNELS.setAiPanelPrefs, patch))
  },
  async getDefaultSaveDir() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.getDefaultSaveDir)
    return typeof result === 'string' ? result : ''
  },
  async getDefaultAppStatus() {
    return normalizeDefaultAppStatus(await ipcRenderer.invoke(HOME_CHANNELS.getDefaultAppStatus))
  },
  async setDefaultApp() {
    return normalizeDefaultAppStatus(await ipcRenderer.invoke(HOME_CHANNELS.setDefaultApp))
  },
  async pickDefaultSaveDir() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.pickDefaultSaveDir)
    return typeof result === 'string' && result ? result : null
  },
  onThemeChanged(handler) {
    const listener = (_event: Electron.IpcRendererEvent, theme: unknown) => {
      if (theme === 'light' || theme === 'dark' || theme === 'system') handler(theme)
    }
    ipcRenderer.on('app:theme-changed', listener)
    return () => ipcRenderer.removeListener('app:theme-changed', listener)
  },
  onDocumentThemeChanged(handler) {
    const listener = (_event: Electron.IpcRendererEvent, theme: unknown) => {
      if (theme === 'light' || theme === 'dark' || theme === 'follow') handler(theme)
    }
    ipcRenderer.on('app:document-theme-changed', listener)
    return () => ipcRenderer.removeListener('app:document-theme-changed', listener)
  },
  async openGenTeam() {
    await ipcRenderer.invoke(HOME_CHANNELS.openGenTeam)
  },
  async openCreditUsage() {
    await ipcRenderer.invoke(HOME_CHANNELS.openCreditUsage)
  },
  async openGitHubRepo() {
    await ipcRenderer.invoke(HOME_CHANNELS.openGitHubRepo)
  },
  async githubStars() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.githubStars)
    return typeof result === 'number' && Number.isFinite(result) ? result : null
  },
  async starPromptShouldShow() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.starPromptShouldShow)
    const raw = (result ?? {}) as { show?: unknown; docOpens?: unknown }
    return {
      show: raw.show === true,
      docOpens:
        typeof raw.docOpens === 'number' && Number.isFinite(raw.docOpens) ? raw.docOpens : 0,
    }
  },
  async starPromptAction(action) {
    if (action !== 'starred' && action !== 'later') throw new Error('Invalid star prompt action.')
    await ipcRenderer.invoke(HOME_CHANNELS.starPromptAction, action)
  },
  async cloudProjectsCached() {
    const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.cloudProjectsCached)
    return asCloudProjectsSnapshot(result)
  },
  async cloudProjectsSync() {
    // failures (network / CLI) resolve to null so the renderer keeps whatever it has
    try {
      const result: unknown = await ipcRenderer.invoke(HOME_CHANNELS.cloudProjects)
      return asCloudProjectsSnapshot(result)
    } catch {
      return null
    }
  },
  async openCloudProject(projectUrl) {
    if (typeof projectUrl !== 'string' || !projectUrl) throw new Error('Invalid project URL.')
    await ipcRenderer.invoke(HOME_CHANNELS.openCloudProject, projectUrl)
  },
  // AI settings channels are registered once by the shell's aggregated docs handlers
  onAiSettingsChanged(handler) {
    const listener = () => handler()
    ipcRenderer.on('ai:settings-changed', listener)
    return () => ipcRenderer.removeListener('ai:settings-changed', listener)
  },
  async getAiSettings() {
    return (await ipcRenderer.invoke('ai:get-settings')) as AiSettings
  },
  async setAiSettings(settings) {
    await ipcRenderer.invoke('ai:set-settings', settings)
  },
  getAiProviders() {
    return AI_PROVIDERS.map((meta) => {
      let defaultBaseUrl = ''
      // genspark routes by model and custom has no default — both stay ''
      if (meta.id !== 'genspark' && !meta.needsBaseUrl && !meta.needsCliPath) {
        defaultBaseUrl = getProviderAdapter(meta.id).resolveEndpoint({
          apiKey: '',
          model: meta.defaultModel,
        }).baseUrl
      }
      return { ...meta, defaultBaseUrl }
    })
  },
  async getCodexModels(cliPath) {
    return (await ipcRenderer.invoke('ai:codex-models', cliPath)) as CodexModelCatalog
  },
  async subscriptionStatus(provider) {
    return (await ipcRenderer.invoke(SUBSCRIPTION_CHANNELS.status, provider)) as SubscriptionStatus
  },
  async connectSubscription(provider) {
    return (await ipcRenderer.invoke(SUBSCRIPTION_CHANNELS.connect, provider)) as SubscriptionResult
  },
  async subscriptionAction(provider, action) {
    return (await ipcRenderer.invoke(
      SUBSCRIPTION_CHANNELS.action,
      provider,
      action,
    )) as SubscriptionResult
  },
  async testSubscription(provider) {
    return (await ipcRenderer.invoke(SUBSCRIPTION_CHANNELS.test, provider)) as SubscriptionResult
  },
  async openSubscriptionConnect(provider) {
    await ipcRenderer.invoke(SUBSCRIPTION_CHANNELS.open, provider)
  },
  onSubscriptionEvent(handler) {
    const listener = (_event: IpcRendererEvent, event: SubscriptionEvent) => handler(event)
    ipcRenderer.on(SUBSCRIPTION_CHANNELS.event, listener)
    return () => ipcRenderer.removeListener(SUBSCRIPTION_CHANNELS.event, listener)
  },
  async getCustomModels(baseUrl, apiKey, api) {
    return (await ipcRenderer.invoke('ai:custom-models', {
      baseUrl,
      apiKey,
      ...(api ? { api } : {}),
    })) as CodexModelCatalog
  },
  async getLocalModels() {
    return (await ipcRenderer.invoke('ai:local-models')) as LocalAiDetection
  },
  async openLocalAiDownload(kind) {
    await ipcRenderer.invoke('ai:local-download', kind)
  },
  async signInWithOpenRouter(options) {
    return (await ipcRenderer.invoke('ai:openrouter-sign-in', {
      useFree: options?.useFree === true,
    })) as OpenRouterSignInResult
  },
  async cancelOpenRouterSignIn() {
    await ipcRenderer.invoke('ai:openrouter-sign-in-cancel')
  },
  async testAiSettings(settings) {
    const result: unknown = await ipcRenderer.invoke('ai:chat', {
      settings,
      system: 'You are a connectivity test. Reply with the single word OK.',
      user: 'ping',
    })
    const raw = (result ?? {}) as { ok?: unknown; error?: unknown }
    return raw.ok === true
      ? { ok: true }
      : { ok: false, error: typeof raw.error === 'string' ? raw.error : 'Connection failed' }
  },
  getAiMediaProviders() {
    return AI_MEDIA_PROVIDERS
  },
  getAiSearchProviders() {
    return AI_SEARCH_PROVIDERS
  },
  async testAiSearchSettings(input) {
    const raw = ((await ipcRenderer.invoke('ai:search-test', input)) ?? {}) as {
      ok?: unknown
      error?: unknown
    }
    return raw.ok === true
      ? { ok: true }
      : { ok: false, error: typeof raw.error === 'string' ? raw.error : 'Connection failed' }
  },
  async testAiMediaSettings(input) {
    const raw = ((await ipcRenderer.invoke('ai:media-test', input)) ?? {}) as {
      ok?: unknown
      error?: unknown
    }
    return raw.ok === true
      ? { ok: true }
      : { ok: false, error: typeof raw.error === 'string' ? raw.error : 'Connection failed' }
  },
}

function asCloudProjectsSnapshot(result: unknown): CloudProjectsSnapshot | null {
  if (
    result &&
    typeof result === 'object' &&
    Array.isArray((result as CloudProjectsSnapshot).projects)
  ) {
    return result as CloudProjectsSnapshot
  }
  return null
}

contextBridge.exposeInMainWorld('aiOffice', homeApi)
// the home screen also manages projects (remove, AGENTS.md editor)
exposeOnyouProjectsBridge({ manage: true })
// voice dictation in the AI composer (handlers: apps/shell/src/main/voice/voice-ipc.ts)
contextBridge.exposeInMainWorld('onyouVoice', createVoiceBridge(ipcRenderer))
// Onyou AI account, balance and per-turn credits; absent while the switch is off
exposeOnyouAiBridge(contextBridge, ipcRenderer)

/**
 * Model file naming.
 *
 * The same channel the editor apps expose under this name, so the shared
 * client (`@genoffice/ui`) finds one bridge wherever it runs.
 *
 * A global of its own rather than part of `aiOffice`: `aiOffice` is the
 * shell's home API, and an editor window that reused the name would shadow it
 * there — `window.aiOffice.setTheme` would vanish with it.
 */
const aiNamingApi = {
  suggestFileName(input: { content: string }) {
    return ipcRenderer.invoke('ai:suggest-file-name', input)
  },
}

contextBridge.exposeInMainWorld('aiNamingApi', aiNamingApi)

// The same project:* channels the editor preloads use; the home screen's
// knowledge-base ask panel keeps its thread through them. The handlers are
// registered once by the docs main process in shell mode (registerProjectIpc).
const projectApi: ProjectApi = {
  resolveChat: (args) => ipcRenderer.invoke('project:resolveChat', args),
  appendChat: (args) => ipcRenderer.invoke('project:appendChat', args),
  loadChat: (args) => ipcRenderer.invoke('project:loadChat', args),
  rebindChat: (args) => ipcRenderer.invoke('project:rebindChat', args),
  listChats: (args) => ipcRenderer.invoke('project:listChats', args),
  deleteChat: (args) => ipcRenderer.invoke('project:deleteChat', args),
  getChatState: (args) => ipcRenderer.invoke('project:getChatState', args),
  setChatState: (args) => ipcRenderer.invoke('project:setChatState', args),
}

contextBridge.exposeInMainWorld('projectApi', projectApi)

const integrationsApi: IntegrationsApi = {
  async status() {
    return (await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.status)) as IntegrationsStatus
  },
  async installSkill(target) {
    return (await ipcRenderer.invoke(
      INTEGRATIONS_CHANNELS.installSkill,
      target,
    )) as SkillInstallState
  },
  async uninstallSkill(agentId) {
    return (await ipcRenderer.invoke(
      INTEGRATIONS_CHANNELS.uninstallSkill,
      agentId,
    )) as SkillInstallState
  },
  async sweepLegacySkillCopies() {
    return (await ipcRenderer.invoke(
      INTEGRATIONS_CHANNELS.sweepLegacySkillCopies,
    )) as LegacySweepResult
  },
  async pickSkillDir(title) {
    const r: unknown = await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.pickSkillDir, title)
    return typeof r === 'string' ? r : null
  },
  async saveSkillZip(title) {
    const r: unknown = await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.saveSkillZip, title)
    return typeof r === 'string' ? r : null
  },
  async copyText(text) {
    await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.copyText, text)
  },
  async listSkills() {
    return (await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.listSkills)) as FoundSkill[]
  },
  async skillBody(path) {
    return (await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.skillBody, path)) as string
  },
  async importSkillFolder(title) {
    const r: unknown = await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.importSkillFolder, title)
    return (r as FoundSkill | null) ?? null
  },
  async importSkillZip(title) {
    const r: unknown = await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.importSkillZip, title)
    return (r as FoundSkill | null) ?? null
  },
  async listRecommendedSkills() {
    return (await ipcRenderer.invoke(
      INTEGRATIONS_CHANNELS.listRecommendedSkills,
    )) as RecommendedSkill[]
  },
  async removeSkill(name) {
    await ipcRenderer.invoke(INTEGRATIONS_CHANNELS.removeSkill, name)
  },
  async installRecommendedSkill(name) {
    return (await ipcRenderer.invoke(
      INTEGRATIONS_CHANNELS.installRecommendedSkill,
      name,
    )) as FoundSkill
  },
}
contextBridge.exposeInMainWorld('aiOfficeIntegrations', integrationsApi)

// Skills library: personal skills and the on/off state of the bundled ones
const skillsApi: SkillsApi = {
  list: () => ipcRenderer.invoke(SKILLS_CHANNELS.list),
  upsert: (skill) => ipcRenderer.invoke(SKILLS_CHANNELS.upsert, skill),
  remove: (id) => ipcRenderer.invoke(SKILLS_CHANNELS.remove, id),
  setEnabled: (input) => ipcRenderer.invoke(SKILLS_CHANNELS.setEnabled, input),
  import: () => ipcRenderer.invoke(SKILLS_CHANNELS.import),
  export: (id) => ipcRenderer.invoke(SKILLS_CHANNELS.export, id),
}
contextBridge.exposeInMainWorld('onyouSkills', skillsApi)

// read_url for the Shell chat: main fetches behind the SSRF guard; a refusal
// comes back as a plain message, never as Electron's remote-method wrapper
const webReadApi: WebReadApi = {
  async readUrl(url) {
    const res = (await ipcRenderer.invoke(WEB_READ_CHANNELS.read, { url })) as WebReadResponse
    if (!res.ok) throw new Error(res.message)
    return res.page
  },
}
contextBridge.exposeInMainWorld('onyouWebRead', webReadApi)

// Home › Manage folders › Cloud drives
const cloudDriveApi: CloudDriveApi = {
  status: () => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.status),
  addICloudFolder: () => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.addICloudFolder),
  setGoogleClientId: (clientId) =>
    ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.setGoogleClientId, clientId),
  connectGoogle: () => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.connectGoogle),
  disconnectGoogle: () => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.disconnectGoogle),
  listGoogleFiles: (query) => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.listGoogleFiles, query),
  importGoogleFile: (input) =>
    ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.importGoogleFile, {
      fileId: input.fileId,
      targetFolder: input.targetFolder,
    }),
  uploadGoogleFile: () => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.uploadGoogleFile),
  addMountedDrive: (id) => ipcRenderer.invoke(CLOUD_DRIVE_CHANNELS.addMountedDrive, id),
}
contextBridge.exposeInMainWorld('onyouCloudDrive', cloudDriveApi)

// Home › Plugins › open-source skills and MCP Registry connectors (ids only)
const ossCatalogApi: OssCatalogApi = {
  listSkills: () => ipcRenderer.invoke(OSS_CATALOG_CHANNELS.listSkills),
  installSkill: (id) => ipcRenderer.invoke(OSS_CATALOG_CHANNELS.installSkill, id),
  listConnectors: () => ipcRenderer.invoke(OSS_CATALOG_CHANNELS.listConnectors),
  forgetConnector: (id) => ipcRenderer.invoke(OSS_CATALOG_CHANNELS.forgetConnector, id),
  previewSkill: (id) => ipcRenderer.invoke(OSS_CATALOG_CHANNELS.previewSkill, id),
}
contextBridge.exposeInMainWorld('onyouOssCatalog', ossCatalogApi)

// Home › Plugins › the user's MCP servers, and the Home chat's calls to them
const connectionsApi: ConnectionsApi = {
  list: () => ipcRenderer.invoke(CONNECTIONS_CHANNELS.list),
  save: (input) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.save, input),
  remove: (id) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.remove, id),
  setEnabled: (id, enabled) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.setEnabled, id, enabled),
  setTool: (id, tool, on) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.setTool, id, tool, on),
  test: (id, signIn) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.test, id, signIn),
  cancelTest: (id) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.cancelTest, id),
  signOut: (id) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.signOut, id),
  chatTools: () => ipcRenderer.invoke(CONNECTIONS_CHANNELS.chatTools),
  call: (call) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.call, call),
  cancelCall: (callId) => ipcRenderer.invoke(CONNECTIONS_CHANNELS.cancelCall, callId),
}
contextBridge.exposeInMainWorld('onyouConnections', connectionsApi)

const tabsApi: TabsApi = {
  linkEdited: (ids, chat) => ipcRenderer.invoke(TABS_CHANNELS.linkEdited, ids, chat),
  reviewDirty: (ids) => ipcRenderer.invoke(TABS_CHANNELS.reviewDirty, ids),
  reviewPreview: (id, chat) => ipcRenderer.invoke(TABS_CHANNELS.reviewPreview, id, chat),
  reviewDiscard: async (id) => (await ipcRenderer.invoke(TABS_CHANNELS.reviewDiscard, id)) === true,
  reviewSave: (id) => ipcRenderer.invoke(TABS_CHANNELS.reviewSave, id),
  async list() {
    const result: unknown = await ipcRenderer.invoke(TABS_CHANNELS.list)
    return Array.isArray(result) ? (result as TabSummary[]) : []
  },
  async activate(id) {
    await ipcRenderer.invoke(TABS_CHANNELS.activate, id)
  },
  async close(id) {
    await ipcRenderer.invoke(TABS_CHANNELS.close, id)
  },
  async showMenu(x, y) {
    await ipcRenderer.invoke(TABS_CHANNELS.showMenu, x, y)
  },
  async showNewMenu(x, y) {
    await ipcRenderer.invoke(TABS_CHANNELS.showNewMenu, x, y)
  },
  async showTabMenu(id, x, y) {
    await ipcRenderer.invoke(TABS_CHANNELS.showTabMenu, id, x, y)
  },
  async detach(id) {
    await ipcRenderer.invoke(TABS_CHANNELS.detach, id)
  },
  async tearOff(id, screenX, screenY) {
    const result: unknown = await ipcRenderer.invoke(TABS_CHANNELS.tearOff, id, screenX, screenY)
    return result === true
  },
  dragTornWindow(screenX, screenY) {
    ipcRenderer.send(TABS_CHANNELS.dragTornWindow, screenX, screenY)
  },
  async dockTornWindow(index) {
    await ipcRenderer.invoke(TABS_CHANNELS.dockTornWindow, index)
  },
  async endTornDrag() {
    await ipcRenderer.invoke(TABS_CHANNELS.endTornDrag)
  },
  onDockPreview(handler) {
    const listener = (_event: IpcRendererEvent, preview: { x: number } | null) =>
      handler(preview && typeof preview.x === 'number' ? { x: preview.x } : null)
    ipcRenderer.on(TABS_CHANNELS.dockPreview, listener)
    return () => ipcRenderer.removeListener(TABS_CHANNELS.dockPreview, listener)
  },
  reportDockIndex(index) {
    ipcRenderer.send(TABS_CHANNELS.dockIndex, index)
  },
  async showAppMenu(x, y) {
    await ipcRenderer.invoke(TABS_CHANNELS.showAppMenu, x, y)
  },
  async showFeedbackMenu(x, y) {
    await ipcRenderer.invoke(TABS_CHANNELS.showFeedbackMenu, x, y)
  },
  async reorder(id, toIndex) {
    await ipcRenderer.invoke(TABS_CHANNELS.reorder, id, toIndex)
  },
  onChanged(handler) {
    const listener = (_event: IpcRendererEvent, tabs: TabSummary[]) => handler(tabs)
    ipcRenderer.on(TABS_CHANNELS.changed, listener)
    return () => ipcRenderer.removeListener(TABS_CHANNELS.changed, listener)
  },
  notifyChromePressed() {
    ipcRenderer.send(TABS_CHANNELS.chromePressed)
  },
  onChromePressed(handler) {
    const listener = () => handler()
    ipcRenderer.on('app:chrome-pressed', listener)
    return () => ipcRenderer.removeListener('app:chrome-pressed', listener)
  },
  onStartRename(handler) {
    const listener = (_event: IpcRendererEvent, id: unknown) => {
      if (typeof id === 'string') handler(id)
    }
    ipcRenderer.on(TABS_CHANNELS.startRename, listener)
    return () => ipcRenderer.removeListener(TABS_CHANNELS.startRename, listener)
  },
  async splitLayout() {
    const result: unknown = await ipcRenderer.invoke(TABS_CHANNELS.splitLayout)
    return result && typeof result === 'object' ? (result as SplitLayout) : null
  },
  onSplitLayout(handler) {
    const listener = (_event: IpcRendererEvent, layout: unknown) =>
      handler(layout && typeof layout === 'object' ? (layout as SplitLayout) : null)
    ipcRenderer.on(TABS_CHANNELS.splitLayoutChanged, listener)
    return () => ipcRenderer.removeListener(TABS_CHANNELS.splitLayoutChanged, listener)
  },
  setSplitRatio(ratio, done) {
    ipcRenderer.send(TABS_CHANNELS.setSplitRatio, ratio, done === true)
  },
  setChatColumn(width, focus) {
    ipcRenderer.send(TABS_CHANNELS.setChatColumn, width, focus === true)
  },
  onChatColumnToggle(handler) {
    const listener = () => handler()
    ipcRenderer.on(TABS_CHANNELS.chatColumnToggle, listener)
    return () => ipcRenderer.removeListener(TABS_CHANNELS.chatColumnToggle, listener)
  },
  async toggleSplit() {
    await ipcRenderer.invoke(TABS_CHANNELS.toggleSplit)
  },
  async splitPair(leftId, rightId, focusLeft) {
    if (typeof leftId !== 'string' || typeof rightId !== 'string') return false
    return (await ipcRenderer.invoke(TABS_CHANNELS.splitPair, leftId, rightId, focusLeft)) === true
  },
  async closeEmptySide() {
    await ipcRenderer.invoke(TABS_CHANNELS.closeEmptySide)
  },
  async openBeside(request) {
    const result: unknown = await ipcRenderer.invoke(TABS_CHANNELS.openBeside, request)
    return result === true
  },
}

contextBridge.exposeInMainWorld('aiOfficeTabs', tabsApi)
exposeAgentPanelApi()

// open documents dragged from the OS anywhere over Home or the tab strip
installDropOpenBridge((target) => {
  if (!(target instanceof Element)) return undefined
  return (
    target.closest('[data-docs-drop-tab-id]')?.getAttribute('data-docs-drop-tab-id') ?? undefined
  )
})
