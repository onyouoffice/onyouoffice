import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UpdateUiState } from '../src/shared/update-api'

/**
 * Main-process auto-updater flow (src/main/updater.ts): manual-download policy
 * driven by the strong-guidance update window — the renderer's Download /
 * Install / Later actions come back through update-window.ts callbacks.
 */

const nativeUpdater = new EventEmitter()
const appState = { isPackaged: true }

const openExternal = vi.hoisted(() => vi.fn())
const showMessageBox = vi.hoisted(() =>
  vi.fn<(opts: unknown) => Promise<{ response: number }>>(() => Promise.resolve({ response: 0 })),
)
const readFileSyncMock = vi.hoisted(() => vi.fn<(...args: unknown[]) => string>())

vi.mock('electron', () => ({
  autoUpdater: nativeUpdater,
  app: {
    get isPackaged() {
      return appState.isPackaged
    },
    getVersion: () => '0.1.0',
    getPath: () => '/Applications/Onyou Office.app/Contents/MacOS/Onyou Office',
  },
  shell: {
    openExternal: (url: string) => openExternal(url),
  },
  dialog: {
    showMessageBox: (opts: unknown) => showMessageBox(opts),
  },
}))

const macCanSelfUpdate = vi.hoisted(() => vi.fn(() => Promise.resolve(true)))
vi.mock('../src/main/mac-self-update', () => ({
  macCanSelfUpdate: () => macCanSelfUpdate(),
}))

vi.mock('node:fs', () => ({
  readFileSync: (...args: unknown[]) => readFileSyncMock(...args),
}))

type Listener = (...args: unknown[]) => unknown

const updaterState = {
  listeners: new Map<string, Listener>(),
  autoDownload: true,
  autoInstallOnAppQuit: false,
  disableDifferentialDownload: false,
  channel: null as string | null,
  allowDowngrade: false,
}
const checkForUpdates = vi.fn<() => Promise<{ isUpdateAvailable: boolean } | null>>(() =>
  Promise.resolve(null),
)
const downloadUpdate = vi.fn<(token?: FakeCancellationToken) => Promise<unknown>>(() =>
  Promise.resolve([]),
)
class FakeCancellationToken {
  cancelled = false
  cancel(): void {
    this.cancelled = true
  }
}
const quitAndInstall = vi.fn()

vi.mock('electron-updater', () => ({
  CancellationToken: FakeCancellationToken,
  autoUpdater: {
    setFeedURL: vi.fn(),
    on: (event: string, listener: Listener) => {
      updaterState.listeners.set(event, listener)
    },
    checkForUpdates: () => checkForUpdates(),
    downloadUpdate: (token?: FakeCancellationToken) => downloadUpdate(token),
    quitAndInstall: (...args: unknown[]) => quitAndInstall(...(args as [boolean, boolean])),
    set autoDownload(v: boolean) {
      updaterState.autoDownload = v
    },
    set autoInstallOnAppQuit(v: boolean) {
      updaterState.autoInstallOnAppQuit = v
    },
    set disableDifferentialDownload(v: boolean) {
      updaterState.disableDifferentialDownload = v
    },
    set channel(v: string | null) {
      updaterState.channel = v
      // mirrors electron-updater's real setter side effect: assigning
      // `channel` unconditionally flips allowDowngrade to true
      updaterState.allowDowngrade = true
    },
    get channel() {
      return updaterState.channel
    },
    set allowDowngrade(v: boolean) {
      updaterState.allowDowngrade = v
    },
    get allowDowngrade() {
      return updaterState.allowDowngrade
    },
  },
}))

interface UpdateActions {
  onDownload: () => void
  onInstall: () => void
  onLater: () => void
  onOpenDownload: () => void
}

const showUpdateWindow =
  vi.fn<(parent: unknown, state: UpdateUiState, actions: UpdateActions) => void>()
const prepareUpdate = vi.fn<(state: UpdateUiState, actions: UpdateActions) => void>()
const pushUpdateState = vi.fn<(patch: Partial<UpdateUiState>) => void>()
const closeUpdateWindow = vi.fn()

vi.mock('../src/main/update-window', () => ({
  prepareUpdate: (state: UpdateUiState, actions: UpdateActions) => prepareUpdate(state, actions),
  showUpdateWindow: (...args: [unknown, UpdateUiState, UpdateActions]) => showUpdateWindow(...args),
  pushUpdateState: (patch: Partial<UpdateUiState>) => pushUpdateState(patch),
  closeUpdateWindow: () => closeUpdateWindow(),
  isUpdateWindowOpen: () => false,
  setUpdateParentWindow: () => {},
  clearUpdateState: () => closeUpdateWindow(),
}))

const FIRST_CHECK_DELAY_MS = 15_000
const RECHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

let platformSpy: { restore: () => void } | null = null

function setPlatform(platform: string): void {
  const original = Object.getOwnPropertyDescriptor(process, 'platform')!
  Object.defineProperty(process, 'platform', { value: platform })
  platformSpy = {
    restore: () => Object.defineProperty(process, 'platform', original),
  }
}

async function loadUpdater() {
  return import('../src/main/updater')
}

async function flushAsync(): Promise<void> {
  // drain promise chains queued by download callbacks
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

function lastShownState(): UpdateUiState {
  return showUpdateWindow.mock.calls.at(-1)![1]
}

function lastShownActions(): UpdateActions {
  return showUpdateWindow.mock.calls.at(-1)![2]
}

function completeDownload(version: string): void {
  updaterState.listeners.get('update-downloaded')!({ version })
  if (process.platform === 'darwin') nativeUpdater.emit('update-downloaded')
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  appState.isPackaged = true
  delete process.env.GENOFFICE_FAKE_UPDATE
  nativeUpdater.removeAllListeners()
  updaterState.listeners.clear()
  updaterState.autoDownload = true
  updaterState.autoInstallOnAppQuit = false
  updaterState.disableDifferentialDownload = false
  updaterState.channel = null
  updaterState.allowDowngrade = false
  checkForUpdates.mockClear()
  downloadUpdate.mockReset()
  downloadUpdate.mockImplementation(() => Promise.resolve([]))
  quitAndInstall.mockClear()
  prepareUpdate.mockClear()
  showUpdateWindow.mockClear()
  pushUpdateState.mockClear()
  closeUpdateWindow.mockClear()
  openExternal.mockClear()
  showMessageBox.mockReset()
  showMessageBox.mockImplementation(() => Promise.resolve({ response: 0 }))
  macCanSelfUpdate.mockReset()
  macCanSelfUpdate.mockImplementation(() => Promise.resolve(true))
  readFileSyncMock.mockReset()
  readFileSyncMock.mockImplementation(() => {
    throw new Error('no app-update.yml')
  })
  setPlatform('darwin')
})

afterEach(() => {
  vi.useRealTimers()
  platformSpy?.restore()
  platformSpy = null
  delete process.env.GENOFFICE_FAKE_UPDATE
})

describe('initAutoUpdater', () => {
  it('routes Store updates to Windows and never starts the NSIS updater', async () => {
    const original = Object.getOwnPropertyDescriptor(process, 'windowsStore')
    Object.defineProperty(process, 'windowsStore', { value: true, configurable: true })
    try {
      const { initAutoUpdater, checkForUpdatesNow, applyUpdateChannel } = await loadUpdater()
      initAutoUpdater(() => null)
      applyUpdateChannel('beta')
      vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
      await checkForUpdatesNow()
      expect(openExternal).toHaveBeenCalledWith('ms-windows-store://downloadsandupdates')
      expect(checkForUpdates).not.toHaveBeenCalled()
      expect(updaterState.listeners.size).toBe(0)
    } finally {
      if (original) Object.defineProperty(process, 'windowsStore', original)
      else Reflect.deleteProperty(process, 'windowsStore')
    }
  })

  it('does nothing in unpacked (dev) runs without the fake-update env', async () => {
    appState.isPackaged = false
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(updaterState.listeners.size).toBe(0)
    expect(checkForUpdates).not.toHaveBeenCalled()
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('does nothing on unsupported platforms', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(updaterState.listeners.size).toBe(0)
    expect(checkForUpdates).not.toHaveBeenCalled()
  })

  it('configures manual full-package download and checks after the initial delay', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    expect(updaterState.autoDownload).toBe(false)
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
    expect(updaterState.disableDifferentialDownload).toBe(true)
    expect(checkForUpdates).not.toHaveBeenCalled()
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
  })

  it('re-checks on the periodic interval', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(RECHECK_INTERVAL_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('skips background checks while automatic checking is off, and resumes when it is back on', async () => {
    let auto = false
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => auto,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS + RECHECK_INTERVAL_MS)
    expect(checkForUpdates).not.toHaveBeenCalled()
    // an explicit Help › Check for Updates… still asks the feed
    void checkForUpdatesNow()
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    auto = true
    vi.advanceTimersByTime(RECHECK_INTERVAL_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('is idempotent across repeated init calls', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
  })

  it('opens the update window with the available state when an update is found', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    const state = lastShownState()
    expect(state.phase).toBe('available')
    expect(state.version).toBe('0.2.0')
    expect(state.currentVersion).toBe('0.1.0')
    expect(state.percent).toBe(0)
    // strings are localized main-side and pushed into the window state
    expect(state.strings.title.length).toBeGreaterThan(0)
    expect(state.strings.install.length).toBeGreaterThan(0)
  })

  it('keeps a manual-only Mac update available without interrupting a background check', async () => {
    macCanSelfUpdate.mockImplementation(() => Promise.resolve(false))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      () => true,
    )
    await flushAsync()
    expect(updaterState.autoInstallOnAppQuit).toBe(false)
    // A background check only posts the offer to the shell.
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({
      version: '0.2.0',
      files: [{ url: 'Onyou-Office-0.2.0-arm64.dmg' }, { url: 'Onyou-Office-0.2.0-arm64.zip' }],
    })
    expect(downloadUpdate).not.toHaveBeenCalled()
    expect(showUpdateWindow).not.toHaveBeenCalled()
    expect(prepareUpdate).toHaveBeenCalledOnce()
    const [state, actions] = prepareUpdate.mock.calls[0]!
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'manual' })
    expect(state.installOnQuit).toBe(false)
    expect(state.phase).toBe('manual')
    expect(state.strings.manualDesc).toMatch(/can't install updates by itself/)
    // Settings' "Update to…" and the card's own buttons cannot start the download either
    actions.onDownload()
    actions.onInstall()
    vi.advanceTimersByTime(0)
    expect(downloadUpdate).not.toHaveBeenCalled()
    expect(quitAndInstall).not.toHaveBeenCalled()
    actions.onOpenDownload()
    expect(openExternal).toHaveBeenCalledWith(
      expect.stringMatching(/\/releases\/download\/v0\.2\.0\/Onyou-Office-0\.2\.0-arm64\.dmg$/),
    )
  })

  it('opens the manual offer for a user-initiated check on an ad hoc signed build', async () => {
    macCanSelfUpdate.mockResolvedValue(false)
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    await flushAsync()
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    expect(showUpdateWindow).not.toHaveBeenCalled()
    const checking = checkForUpdatesNow()
    available({ version: '0.2.0' })
    await checking
    expect(lastShownState()).toMatchObject({ phase: 'manual', installOnQuit: false })
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('honours the preference for interactive checks on a manual-only build', async () => {
    macCanSelfUpdate.mockResolvedValue(false)
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      () => false,
    )
    await flushAsync()
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(lastShownState()).toMatchObject({ phase: 'manual', installOnQuit: false })
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('starts the download and pushes progress when the user clicks download', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    lastShownActions().onDownload()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'downloading', percent: 0 })
    expect(downloadUpdate).toHaveBeenCalledTimes(1)

    updaterState.listeners.get('download-progress')!({ percent: 42 })
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'downloading', percent: 42 })

    completeDownload('0.2.0')
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'downloaded', percent: 100 })
  })

  it('waits for macOS to stage the zip before offering a restart', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    const actions = lastShownActions()
    actions.onInstall()
    actions.onDownload()
    updaterState.listeners.get('update-downloaded')!({ version: '0.2.0' })
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloading', percent: 100 })
    actions.onInstall()
    vi.advanceTimersByTime(0)
    expect(quitAndInstall).not.toHaveBeenCalled()
    expect(closeUpdateWindow).not.toHaveBeenCalled()
    nativeUpdater.emit('update-downloaded')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(nativeUpdater.listenerCount('update-downloaded')).toBe(0)
  })

  it('recovers from native verification failure after a quiet zip download', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    updaterState.listeners.get('update-downloaded')!({ version: '0.2.0' })
    updaterState.listeners.get('error')!(new Error('signature mismatch'))
    expect(nativeUpdater.listenerCount('update-downloaded')).toBe(0)
    nativeUpdater.emit('update-downloaded')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'error' })
    available({ version: '0.2.0' })
    expect(downloadUpdate).toHaveBeenCalledTimes(2)
    completeDownload('0.2.0')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('ignores a late native confirmation after leaving the channel', async () => {
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    lastShownActions().onDownload()
    updaterState.listeners.get('update-downloaded')!({ version: '0.2.0' })
    applyUpdateChannel('beta')
    expect(nativeUpdater.listenerCount('update-downloaded')).toBe(0)
    nativeUpdater.emit('update-downloaded')
    expect(pushUpdateState).not.toHaveBeenCalledWith({ phase: 'downloaded', percent: 100 })
    expect(updaterState.autoInstallOnAppQuit).toBe(false)
  })

  it('does not run a deferred install after switching channels', async () => {
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    lastShownActions().onInstall()
    applyUpdateChannel('beta')
    vi.advanceTimersByTime(0)
    expect(quitAndInstall).not.toHaveBeenCalled()
  })

  it('surfaces a failed download as the error phase', async () => {
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('offline')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    lastShownActions().onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'error' })
  })

  it('closes the window and installs on restart when the user confirms', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    lastShownActions().onInstall()
    expect(closeUpdateWindow).toHaveBeenCalledTimes(1)
    // quitAndInstall is deferred so the window can finish closing first
    expect(quitAndInstall).not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)
    expect(quitAndInstall).toHaveBeenCalledWith(true, true)
  })

  it('does not re-prompt for a version the user dismissed this session', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    lastShownActions().onLater()
    expect(closeUpdateWindow).toHaveBeenCalledTimes(1)

    available({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)

    // a newer version prompts again
    available({ version: '0.3.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
  })

  it('swallows background check failures', async () => {
    checkForUpdates.mockImplementation(() => Promise.reject(new Error('offline')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    await flushAsync()
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('defaults to the stable (latest) feed channel', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    expect(updaterState.channel).toBe('latest')
    // must never allow a downgrade, despite electron-updater's channel setter
    // side effect
    expect(updaterState.allowDowngrade).toBe(false)
  })

  it('starts on the beta feed when the beta channel is passed in', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null, 'beta')
    expect(updaterState.channel).toBe('beta')
    // must never allow a downgrade, despite electron-updater's channel setter
    // side effect
    expect(updaterState.allowDowngrade).toBe(false)
  })

  it('applyUpdateChannel switches the feed and re-checks immediately', async () => {
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    expect(checkForUpdates).not.toHaveBeenCalled()
    applyUpdateChannel('beta')
    expect(updaterState.channel).toBe('beta')
    expect(updaterState.allowDowngrade).toBe(false)
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    applyUpdateChannel('stable')
    expect(updaterState.channel).toBe('latest')
    expect(updaterState.allowDowngrade).toBe(false)
    expect(checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('applyUpdateChannel drops a downloaded package of the previous channel', async () => {
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
    lastShownActions().onLater()

    applyUpdateChannel('beta')
    // the stale package must not install on quit or via a stale window action
    expect(updaterState.autoInstallOnAppQuit).toBe(false)
    lastShownActions().onInstall()
    vi.advanceTimersByTime(0)
    expect(quitAndInstall).not.toHaveBeenCalled()

    // the new channel's version is offered from scratch, not swallowed
    available({ version: '0.3.0-beta.1' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(lastShownState().phase).toBe('available')
    expect(lastShownState().version).toBe('0.3.0-beta.1')
    lastShownActions().onDownload()
    expect(downloadUpdate).toHaveBeenCalledTimes(2)
    // a late completion of the old channel's download is ignored
    updaterState.listeners.get('update-downloaded')!({ version: '0.2.0' })
    expect(pushUpdateState).not.toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    completeDownload('0.3.0-beta.1')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
    lastShownActions().onInstall()
    vi.advanceTimersByTime(0)
    expect(quitAndInstall).toHaveBeenCalledWith(true, true)
  })

  it('applyUpdateChannel cancels an in-flight download and shields the new one from its leftovers', async () => {
    let rejectOld: (err: Error) => void = () => {}
    downloadUpdate.mockImplementationOnce(() => new Promise((_, reject) => (rejectOld = reject)))
    downloadUpdate.mockImplementation(() => new Promise(() => {}))
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    updaterState.listeners.get('download-progress')!({ percent: 37 })
    const oldToken = downloadUpdate.mock.calls[0][0]!

    applyUpdateChannel('beta')
    expect(closeUpdateWindow).toHaveBeenCalledTimes(1)
    expect(oldToken.cancelled).toBe(true)
    // progress still trickling out of the dropped request is ignored
    updaterState.listeners.get('download-progress')!({ percent: 40 })
    expect(pushUpdateState).not.toHaveBeenCalledWith({ phase: 'downloading', percent: 40 })

    available({ version: '0.3.0-beta.1' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(lastShownState().phase).toBe('available')
    expect(lastShownState().percent).toBe(0)
    lastShownActions().onDownload()
    expect(downloadUpdate).toHaveBeenCalledTimes(2)
    expect(downloadUpdate.mock.calls[1][0]).not.toBe(oldToken)

    // the dropped request's late rejection must not fail the new download
    rejectOld(new Error('cancelled'))
    await flushAsync()
    expect(pushUpdateState).not.toHaveBeenCalledWith({ phase: 'error' })
    updaterState.listeners.get('download-progress')!({ percent: 5 })
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloading', percent: 5 })
  })

  it('applyUpdateChannel is a no-op before the real updater is active', async () => {
    appState.isPackaged = false
    const { initAutoUpdater, applyUpdateChannel } = await loadUpdater()
    initAutoUpdater(() => null)
    applyUpdateChannel('beta')
    expect(updaterState.channel).toBeNull()
    expect(checkForUpdates).not.toHaveBeenCalled()
  })
})

describe('quiet background updates (genoffice#2389)', () => {
  const silent = () => true

  it('honors a saved opt-out and asks before downloading', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      () => false,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('defaults to a background download and publishes one offer without forcing a restart', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    expect(prepareUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ version: '0.2.0', installOnQuit: true }),
      expect.objectContaining({ onInstall: expect.any(Function) }),
    )
    available({ version: '0.2.0' })
    completeDownload('0.2.0')
    available({ version: '0.2.0' })
    expect(prepareUpdate).toHaveBeenCalledTimes(1)
    expect(downloadUpdate).toHaveBeenCalledTimes(1)
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(showUpdateWindow).not.toHaveBeenCalled()
    expect(quitAndInstall).not.toHaveBeenCalled()
  })

  it('a quiet download stays quiet and installs the package on quit', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      silent,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(showUpdateWindow).not.toHaveBeenCalled()

    updaterState.listeners.get('download-progress')!({ percent: 50 })
    completeDownload('0.2.0')

    expect(showUpdateWindow).not.toHaveBeenCalled()
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
  })

  it('a failed quiet download stays quiet too: the next check retries', async () => {
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('network')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      silent,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    await flushAsync()

    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('keeps the manual fallback after two failed background downloads', async () => {
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    const available = updaterState.listeners.get('update-available')!
    const fail = updaterState.listeners.get('error')!
    for (let attempt = 0; attempt < 2; attempt++) {
      available({ version: '0.2.0' })
      fail(new Error('download failed'))
    }
    available({ version: '0.2.0' })
    expect(downloadUpdate).toHaveBeenCalledTimes(2)
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'manual' })
    expect(showUpdateWindow).not.toHaveBeenCalled()
    available({ version: '0.3.0' })
    expect(downloadUpdate).toHaveBeenCalledTimes(3)
  })

  it('a manual check after a quiet download shows the package is ready', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      silent,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    completeDownload('0.2.0')
    expect(showUpdateWindow).not.toHaveBeenCalled()

    void checkForUpdatesNow()
    await flushAsync()
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })

    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(lastShownState().phase).toBe('downloaded')
  })

  it('a check the user asked for still reports a failure', async () => {
    checkForUpdates.mockRejectedValueOnce(new Error('network'))
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      silent,
    )
    void checkForUpdatesNow()
    await flushAsync()

    expect(showMessageBox).toHaveBeenCalled()
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('a check the user asked for still opens the card', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      silent,
    )
    void checkForUpdatesNow()
    await flushAsync()

    updaterState.listeners.get('update-available')!({ version: '0.2.0' })

    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(downloadUpdate).not.toHaveBeenCalled()
  })
})

describe('manual download fallback', () => {
  const macFiles = [
    { url: 'GenOffice-0.2.0-arm64.zip' },
    { url: 'GenOffice-0.2.0.zip' },
    { url: 'GenOffice-0.2.0-arm64.dmg' },
    { url: 'GenOffice-0.2.0.dmg' },
  ]

  function setArch(arch: string): () => void {
    const original = Object.getOwnPropertyDescriptor(process, 'arch')!
    Object.defineProperty(process, 'arch', { value: arch })
    return () => Object.defineProperty(process, 'arch', original)
  }

  async function failTwiceIntoManual(files: { url: string }[]): Promise<UpdateActions> {
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('team id changed')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0', files })
    const actions = lastShownActions()
    actions.onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'error' })
    actions.onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'manual' })
    return actions
  }

  it('opens the feed-derived installer matching channel base URL and arm64 arch', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('provider: generic\nurl: https://cdn.example.com/mac/\n')
    const restoreArch = setArch('arm64')
    try {
      const actions = await failTwiceIntoManual(macFiles)
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0-arm64.dmg',
      )
    } finally {
      restoreArch()
    }
  })

  it('picks the arch-less dmg for x64 installs', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: https://cdn.example.com/mac\n')
    const restoreArch = setArch('x64')
    try {
      const actions = await failTwiceIntoManual(macFiles)
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0.dmg',
      )
    } finally {
      restoreArch()
    }
  })

  const winFiles = [
    { url: 'GenOfficeSetup-v0.2.0.exe' },
    { url: 'GenOfficeSetup-v0.2.0-arm64.exe' },
  ]

  it('picks the arm64 installer on Windows arm64', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: https://cdn.example.com/win\n')
    platformSpy?.restore()
    setPlatform('win32')
    const restoreArch = setArch('arm64')
    try {
      const actions = await failTwiceIntoManual(winFiles)
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOfficeSetup-v0.2.0-arm64.exe',
      )
    } finally {
      restoreArch()
    }
  })

  it('picks the arch-less installer on Windows x64 even when arm64 is listed', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: https://cdn.example.com/win\n')
    platformSpy?.restore()
    setPlatform('win32')
    const restoreArch = setArch('x64')
    try {
      const actions = await failTwiceIntoManual([...winFiles].reverse())
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOfficeSetup-v0.2.0.exe',
      )
    } finally {
      restoreArch()
    }
  })

  it('falls back to the x64 installer on Windows arm64 when the feed predates arm64', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: https://cdn.example.com/win\n')
    platformSpy?.restore()
    setPlatform('win32')
    const restoreArch = setArch('arm64')
    try {
      const actions = await failTwiceIntoManual([{ url: 'GenOfficeSetup-v0.2.0.exe' }])
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOfficeSetup-v0.2.0.exe',
      )
    } finally {
      restoreArch()
    }
  })

  it('rebuilds absolute metadata URLs against the trusted feed base', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: https://cdn.example.com/mac\n')
    const restoreArch = setArch('arm64')
    try {
      const actions = await failTwiceIntoManual([
        { url: 'https://attacker.example/GenOffice-0.2.0-arm64.zip' },
        { url: 'https://attacker.example/GenOffice-0.2.0-arm64.dmg' },
        { url: 'https://attacker.example/GenOffice-0.2.0.dmg' },
      ])
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0-arm64.dmg',
      )
    } finally {
      restoreArch()
    }
  })

  it('ignores an inherited non-HTTPS feed URL', async () => {
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    readFileSyncMock.mockReturnValue('url: http://cdn.example.com/mac\n')
    // pin the arch: the dmg picked follows process.arch (x64 on Linux CI runners)
    const restoreArch = setArch('arm64')
    try {
      const actions = await failTwiceIntoManual(macFiles)
      actions.onOpenDownload()
      expect(openExternal).toHaveBeenCalledWith(
        'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0-arm64.dmg',
      )
    } finally {
      restoreArch()
    }
  })

  it('uses the public release when no baked feed is present', async () => {
    // readFileSyncMock throws by default (no app-update.yml)
    const actions = await failTwiceIntoManual([
      { url: 'https://attacker.example/GenOffice-0.2.0-arm64.dmg' },
    ])
    actions.onOpenDownload()
    expect(openExternal).toHaveBeenCalledWith(
      'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0-arm64.dmg',
    )
  })
})

describe('initAutoUpdater (fake update preview)', () => {
  it('runs a simulated download to completion in unpacked runs', async () => {
    appState.isPackaged = false
    process.env.GENOFFICE_FAKE_UPDATE = '9.9.9'
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    // the fake flow never touches the real updater
    expect(updaterState.listeners.size).toBe(0)

    vi.advanceTimersByTime(1500)
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(lastShownState().version).toBe('9.9.9')

    lastShownActions().onDownload()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'downloading', percent: 0 })
    vi.advanceTimersByTime(3000)
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'downloaded', percent: 100 })
    expect(checkForUpdates).not.toHaveBeenCalled()
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('closes the window on later and install without touching electron-updater', async () => {
    appState.isPackaged = false
    process.env.GENOFFICE_FAKE_UPDATE = '9.9.9'
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    vi.advanceTimersByTime(1500)

    lastShownActions().onLater()
    expect(closeUpdateWindow).toHaveBeenCalledTimes(1)
    lastShownActions().onInstall()
    expect(closeUpdateWindow).toHaveBeenCalledTimes(2)
    expect(quitAndInstall).not.toHaveBeenCalled()
  })
})

describe('checkForUpdatesNow (r148 manual check)', () => {
  function lastDialogOpts(): { type: string; message: string; buttons: string[] } {
    return showMessageBox.mock.calls.at(-1)![0] as never
  }

  it('points installs without a self-update mechanism at the download page', async () => {
    appState.isPackaged = false
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    showMessageBox.mockImplementation(() => Promise.resolve({ response: 1 }))

    await checkForUpdatesNow()

    expect(showMessageBox).toHaveBeenCalledTimes(1)
    expect(lastDialogOpts().buttons.length).toBe(2)
    expect(openExternal).toHaveBeenCalledWith(
      'https://github.com/onyouoffice/onyouoffice/releases/latest',
    )
    expect(checkForUpdates).not.toHaveBeenCalled()
  })

  it("shows you're-up-to-date (with the current version) when nothing newer exists", async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    checkForUpdates.mockImplementation(() => Promise.resolve({ isUpdateAvailable: false } as never))

    await checkForUpdatesNow()

    expect(showMessageBox).toHaveBeenCalledTimes(1)
    expect(lastDialogOpts().type).toBe('info')
    expect(lastDialogOpts().message).toContain('0.1.0')
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('does not report up-to-date when the updater skips the check', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    checkForUpdates.mockImplementation(() => Promise.resolve(null))
    await checkForUpdatesNow()
    expect(lastDialogOpts().type).toBe('warning')
    expect(showUpdateWindow).not.toHaveBeenCalled()
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('keeps a user-requested offer visible if a background timer joins the check', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    let finish!: () => void
    const joined = new Promise<{ isUpdateAvailable: boolean }>((resolve) => {
      finish = () => resolve({ isUpdateAvailable: true })
    })
    checkForUpdates.mockImplementation(() => joined)
    const checking = checkForUpdatesNow()
    await flushAsync()
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    finish()
    await checking
    expect(lastShownState().phase).toBe('available')
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('ignores duplicate clicks while checking and allows a retry afterwards', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    let resolveCheck!: (value: null) => void
    checkForUpdates.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCheck = resolve
        }),
    )
    const pending = checkForUpdatesNow()
    await checkForUpdatesNow()
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    expect(showMessageBox).not.toHaveBeenCalled()
    resolveCheck(null)
    await pending
    await checkForUpdatesNow()
    expect(checkForUpdates).toHaveBeenCalledTimes(2)
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('re-offers a version the user dismissed with "later" this session', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    lastShownActions().onLater()
    // background recheck stays quiet for the dismissed version…
    updaterState.listeners.get('update-available')!({ version: '0.2.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    // …but an explicit user check offers it again, with no extra dialog
    checkForUpdates.mockImplementation(() => {
      updaterState.listeners.get('update-available')!({ version: '0.2.0' })
      return Promise.resolve({ isUpdateAvailable: true } as never)
    })

    await checkForUpdatesNow()

    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(showMessageBox).not.toHaveBeenCalled()
  })

  it('resumes a downloaded update at Restart & Install instead of re-offering the download', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    lastShownActions().onLater()
    checkForUpdates.mockImplementation(() => {
      available({ version: '0.2.0' })
      return Promise.resolve({ isUpdateAvailable: true } as never)
    })

    await checkForUpdatesNow()

    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(lastShownState().phase).toBe('downloaded')
    expect(lastShownState().percent).toBe(100)
    lastShownActions().onDownload()
    expect(downloadUpdate).toHaveBeenCalledTimes(1)
  })

  it('resumes an in-flight download with its progress and does not start a second one', async () => {
    downloadUpdate.mockImplementation(() => new Promise(() => {}))
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    updaterState.listeners.get('download-progress')!({ percent: 37 })
    lastShownActions().onLater()
    checkForUpdates.mockImplementation(() => {
      available({ version: '0.2.0' })
      return Promise.resolve({ isUpdateAvailable: true } as never)
    })

    await checkForUpdatesNow()

    expect(lastShownState().phase).toBe('downloading')
    expect(lastShownState().percent).toBe(37)
    lastShownActions().onDownload()
    expect(downloadUpdate).toHaveBeenCalledTimes(1)
  })

  it('leaves a newer version alone while the previous one is downloading or downloaded', async () => {
    downloadUpdate.mockImplementation(() => new Promise(() => {}))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    available({ version: '0.3.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    completeDownload('0.2.0')
    available({ version: '0.3.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    lastShownActions().onDownload()
    expect(downloadUpdate).toHaveBeenCalledTimes(1)
  })

  it('brings back the in-progress flow when a manual check finds a newer version mid-download', async () => {
    downloadUpdate.mockImplementation(() => new Promise(() => {}))
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    updaterState.listeners.get('download-progress')!({ percent: 58 })
    lastShownActions().onLater()
    // background recheck with a newer version stays quiet…
    available({ version: '0.3.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    // …an explicit check re-opens the download that is already running
    checkForUpdates.mockImplementation(() => {
      available({ version: '0.3.0' })
      return Promise.resolve({ isUpdateAvailable: true } as never)
    })

    await checkForUpdatesNow()

    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(lastShownState().version).toBe('0.2.0')
    expect(lastShownState().phase).toBe('downloading')
    expect(lastShownState().percent).toBe(58)
    expect(showMessageBox).not.toHaveBeenCalled()
  })

  it('offers a newer version from scratch after the previous download failed', async () => {
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('offline')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)
    const available = updaterState.listeners.get('update-available')!
    available({ version: '0.2.0' })
    lastShownActions().onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'error' })
    available({ version: '0.3.0' })
    expect(showUpdateWindow).toHaveBeenCalledTimes(2)
    expect(lastShownState().version).toBe('0.3.0')
    expect(lastShownState().phase).toBe('available')
    expect(lastShownState().percent).toBe(0)
  })

  it('shows the failure dialog when the check itself fails', async () => {
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)
    checkForUpdates.mockImplementation(() => Promise.reject(new Error('offline')))

    await checkForUpdatesNow()

    expect(showMessageBox).toHaveBeenCalledTimes(1)
    expect(lastDialogOpts().type).toBe('warning')
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('re-shows the simulated update window in GENOFFICE_FAKE_UPDATE runs', async () => {
    appState.isPackaged = false
    process.env.GENOFFICE_FAKE_UPDATE = '9.9.9'
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)

    await checkForUpdatesNow()

    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(lastShownState().version).toBe('9.9.9')
    expect(showMessageBox).not.toHaveBeenCalled()
  })
})

describe('linux deb self-update (genoffice#2325)', () => {
  // electron-builder's FpmTarget bakes `package-type` ("deb") next to
  // app-update.yml and electron-updater reads that file to pick DebUpdater.
  // The gate in initAutoUpdater must treat it like the APPIMAGE env var: the
  // updater starts, the background timer is registered, and a manual check
  // consults the feed instead of claiming the automatic update "failed".
  function mockLinuxFiles(packageType: string | null, feedYaml: string): void {
    readFileSyncMock.mockImplementation(((p: unknown) => {
      const s = String(p)
      if (s.endsWith('package-type')) {
        if (packageType === null) throw new Error('no package-type')
        return packageType
      }
      if (s.endsWith('app-update.yml')) return feedYaml
      throw new Error('no app-update.yml')
    }) as never)
  }

  afterEach(() => {
    delete process.env.APPIMAGE
  })

  it('activates the updater and its background timer for a deb install', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    expect(updaterState.listeners.size).toBeGreaterThan(0)
    expect(updaterState.autoDownload).toBe(false)
    expect(updaterState.disableDifferentialDownload).toBe(true)
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(RECHECK_INTERVAL_MS)
    expect(checkForUpdates).toHaveBeenCalledTimes(2)
  })

  it('keeps a deb install on the explicit install button', async () => {
    // DebUpdater installs through `dpkg -i` behind pkexec; installing that on
    // quit would open a root password dialog the user did not ask for
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    expect(updaterState.autoInstallOnAppQuit).toBe(false)
    updaterState.listeners.get('update-available')!({ version: '0.2.0', files: [] })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(updaterState.autoInstallOnAppQuit).toBe(false)
  })

  it('still installs on quit for an AppImage run', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    process.env.APPIMAGE = '/opt/GenOffice.AppImage'
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    expect(updaterState.autoInstallOnAppQuit).toBe(true)
    updaterState.listeners.get('update-available')!({ version: '0.2.0', files: [] })
    lastShownActions().onDownload()
    completeDownload('0.2.0')
    expect(pushUpdateState).toHaveBeenLastCalledWith({ phase: 'downloaded', percent: 100 })
    expect(updaterState.autoInstallOnAppQuit).toBe(true)
  })

  it('shows the card instead of downloading quietly for a deb install', async () => {
    // "install silently" ends in an install on quit, which a deb must not do
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(
      () => null,
      'stable',
      () => true,
      () => true,
    )
    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    updaterState.listeners.get('update-available')!({ version: '0.2.0', files: [] })

    expect(showUpdateWindow).toHaveBeenCalledTimes(1)
    expect(downloadUpdate).not.toHaveBeenCalled()
  })

  it('stays inactive on Linux with neither APPIMAGE nor a package-type', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    mockLinuxFiles(null, 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
    expect(updaterState.listeners.size).toBe(0)
    expect(checkForUpdates).not.toHaveBeenCalled()
  })

  it.each(['rpm', 'pacman', 'flatpak'])(
    'stays inactive for a %s package-type, which the feed does not publish',
    async (pkg) => {
      platformSpy?.restore()
      setPlatform('linux')
      delete process.env.APPIMAGE
      mockLinuxFiles(pkg, 'url: https://cdn.example.com/linux\n')
      const { initAutoUpdater } = await loadUpdater()
      initAutoUpdater(() => null)

      vi.advanceTimersByTime(FIRST_CHECK_DELAY_MS)
      expect(updaterState.listeners.size).toBe(0)
      expect(checkForUpdates).not.toHaveBeenCalled()
    },
  )

  it('a manual check on a deb install consults the feed instead of claiming failure', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    const { initAutoUpdater, checkForUpdatesNow } = await loadUpdater()
    initAutoUpdater(() => null)

    checkForUpdates.mockImplementation(() => Promise.resolve({ isUpdateAvailable: false } as never))
    await checkForUpdatesNow()

    expect(checkForUpdates).toHaveBeenCalledTimes(1)
    expect(showMessageBox).toHaveBeenCalledTimes(1)
    // "You're up to date", not the "Automatic update failed…" dialog
    const opts = showMessageBox.mock.calls.at(-1)![0] as { message: string }
    expect(opts.message).not.toContain('Automatic update failed')
    expect(showUpdateWindow).not.toHaveBeenCalled()
  })

  it('offers the .deb to a deb install that fails twice', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    delete process.env.APPIMAGE
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('dpkg failed')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    updaterState.listeners.get('update-available')!({
      version: '0.2.0',
      files: [{ url: 'GenOffice-0.2.0.AppImage' }, { url: 'genoffice_0.2.0_amd64.deb' }],
    })
    const actions = lastShownActions()
    actions.onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'error' })
    actions.onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'manual' })

    actions.onOpenDownload()
    expect(openExternal).toHaveBeenCalledWith(
      'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/genoffice_0.2.0_amd64.deb',
    )
  })

  it('still offers the AppImage to an AppImage run that fails twice', async () => {
    platformSpy?.restore()
    setPlatform('linux')
    process.env.APPIMAGE = '/opt/GenOffice.AppImage'
    Object.defineProperty(process, 'resourcesPath', { value: '/res', configurable: true })
    mockLinuxFiles('deb', 'url: https://cdn.example.com/linux\n')
    downloadUpdate.mockImplementation(() => Promise.reject(new Error('offline')))
    const { initAutoUpdater } = await loadUpdater()
    initAutoUpdater(() => null)

    updaterState.listeners.get('update-available')!({
      version: '0.2.0',
      files: [{ url: 'genoffice_0.2.0_amd64.deb' }, { url: 'GenOffice-0.2.0.AppImage' }],
    })
    const actions = lastShownActions()
    actions.onDownload()
    await flushAsync()
    actions.onDownload()
    await flushAsync()
    expect(pushUpdateState).toHaveBeenCalledWith({ phase: 'manual' })

    actions.onOpenDownload()
    expect(openExternal).toHaveBeenCalledWith(
      'https://github.com/onyouoffice/onyouoffice/releases/download/v0.2.0/GenOffice-0.2.0.AppImage',
    )
  })
})
