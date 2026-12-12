/// IPC for the skills library (see skills-service.ts). Import and export open
/// their file dialogs here, so the renderer never passes a path.

import { writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { app, dialog, ipcMain } from 'electron'
import type { BrowserWindow } from 'electron'
import { createNodePersonalSkillStore } from '@genoffice/agent-core/skills-engine/node'
import type { PersonalSkillStore } from '@genoffice/agent-core/skills-engine'
import { SKILLS_CHANNELS, type SkillsImportResult } from '../shared/skills-api'
import { readAppSettings, writeAppSettings } from './app-settings'
import { createSkillsService, DISABLED_SKILLS_KEY, readFileCapped } from './skills-service'

export interface SkillsIpcDeps {
  settingsPath: () => string
  /** directory of the personal library, e.g. userData/personal-skills */
  root: () => string
  window: () => BrowserWindow | null
}

export function registerSkillsIpc(deps: SkillsIpcDeps): void {
  let store: PersonalSkillStore | null = null
  const service = createSkillsService({
    store: () => (store ??= createNodePersonalSkillStore(deps.root())),
    readDisabled: () => readAppSettings(deps.settingsPath())[DISABLED_SKILLS_KEY],
    writeDisabled: (ids) => writeAppSettings(deps.settingsPath(), { [DISABLED_SKILLS_KEY]: ids }),
  })

  ipcMain.handle(SKILLS_CHANNELS.list, () => service.list())
  ipcMain.handle(SKILLS_CHANNELS.upsert, (_e, skill: unknown) => service.upsert(skill))
  ipcMain.handle(SKILLS_CHANNELS.remove, (_e, id: unknown) => service.remove(id))
  ipcMain.handle(SKILLS_CHANNELS.setEnabled, (_e, input: unknown) => service.setEnabled(input))

  ipcMain.handle(SKILLS_CHANNELS.import, async (): Promise<SkillsImportResult | null> => {
    const opts: Electron.OpenDialogOptions = {
      properties: ['openFile'],
      filters: [{ name: 'Skills', extensions: ['md', 'json'] }],
    }
    const win = deps.window()
    const r = await (win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts))
    const path = r.canceled ? undefined : r.filePaths[0]
    if (!path) return null
    return service.importFile(basename(path), (max) => readFileCapped(path, max))
  })

  ipcMain.handle(SKILLS_CHANNELS.export, async (_e, id: unknown): Promise<boolean> => {
    const { text, fileName } = await service.exportText(id)
    const opts: Electron.SaveDialogOptions = {
      defaultPath: join(app.getPath('downloads'), fileName),
      filters: fileName.endsWith('.json')
        ? [{ name: 'JSON', extensions: ['json'] }]
        : [{ name: 'Markdown', extensions: ['md'] }],
    }
    const win = deps.window()
    const r = await (win ? dialog.showSaveDialog(win, opts) : dialog.showSaveDialog(opts))
    if (r.canceled || !r.filePath) return false
    await writeFile(r.filePath, text, 'utf8')
    return true
  })
}
