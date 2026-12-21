import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { DesktopApi, WorkbookSaveRequest } from '../src/shared/desktop-api'

const invoke = vi.fn()
const exposed: Record<string, unknown> = {}

vi.mock('electron', () => ({
  contextBridge: {
    exposeInMainWorld: (name: string, api: unknown) => {
      exposed[name] = api
    },
  },
  ipcRenderer: {
    invoke: (...args: unknown[]) => invoke(...args),
    on: vi.fn(),
    off: vi.fn(),
    once: vi.fn(),
    send: vi.fn(),
    sendSync: vi.fn(),
    removeListener: vi.fn(),
    removeAllListeners: vi.fn(),
  },
  webFrame: { setZoomFactor: vi.fn(), getZoomFactor: () => 1, setVisualZoomLevelLimits: vi.fn() },
  webUtils: { getPathForFile: () => '' },
}))

const SESSION = '3f2b8c0e-5d1a-4e7b-9a6c-1f0e2d3c4b5a'

const request = {
  sessionId: SESSION,
  mode: 'save',
  keepSession: true,
  // the cell edits of a quiet save travel in a staged transfer
  editsTransferId: '9c1d7e2a-4b3f-4a6d-8e5c-7f6a5b4c3d2e',
  edits: [],
  structuralOps: [],
  chartEdits: [],
  visualEdits: [],
  visualAdditions: [],
  tableAdditions: [],
  pivotAdditions: [],
  sheetOps: [],
  sheetOrder: [],
  filterStates: [],
  hyperlinkEdits: [],
  cfStates: [],
  dvStates: [],
  pageSetupStates: [],
  noteStates: [],
  pivotCacheRefreshPaths: [],
  pivotRefreshUpdates: [],
  sheetProtections: [],
  protectedRangeStates: [],
  definedNamesState: null,
  themeState: null,
  workbookProtectionState: null,
  redactionStates: null,
  slicerState: null,
} as unknown as WorkbookSaveRequest

describe('the preload passes a save result on to the renderer', () => {
  let api: DesktopApi

  beforeAll(async () => {
    await import('../src/preload/index')
    api = exposed.desktopApi as DesktopApi
  })

  it('accepts a save that kept the session open', async () => {
    invoke.mockResolvedValueOnce({
      canceled: false,
      sessionKept: true,
      touchedEntries: ['xl/worksheets/sheet1.xml'],
    })
    await expect(api.saveWorkbookEdits(request)).resolves.toEqual({
      canceled: false,
      sessionKept: true,
      touchedEntries: ['xl/worksheets/sheet1.xml'],
    })
  })

  it('rejects a kept session that also carries a workbook, or a save with neither', async () => {
    invoke.mockResolvedValueOnce({
      canceled: false,
      sessionKept: true,
      file: {},
      touchedEntries: [],
    })
    await expect(api.saveWorkbookEdits(request)).rejects.toThrow('Invalid workbook save response.')
    invoke.mockResolvedValueOnce({ canceled: false, sessionKept: false, touchedEntries: [] })
    await expect(api.saveWorkbookEdits(request)).rejects.toThrow('Invalid workbook save response.')
    invoke.mockResolvedValueOnce({ canceled: false, touchedEntries: [] })
    await expect(api.saveWorkbookEdits(request)).rejects.toThrow('Invalid workbook response.')
  })
})
