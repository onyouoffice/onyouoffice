/**
 * Finds the local iCloud Drive folder on macOS so Onyou Office can offer it
 * as a one-click folder shortcut. iCloud syncs it, so plain file I/O works.
 */
import { stat as fsStat } from 'node:fs/promises'
import { homedir as osHomedir } from 'node:os'
import { posix } from 'node:path'

export const ICLOUD_DRIVE_LABEL = 'iCloud Drive'
export const ICLOUD_DRIVE_RELATIVE_PATH = 'Library/Mobile Documents/com~apple~CloudDocs'

export interface ICloudDriveInfo {
  available: boolean
  path: string | null
  label: typeof ICLOUD_DRIVE_LABEL
}

export interface ICloudDetectDeps {
  platform?: NodeJS.Platform
  homedir?: () => string
  fs?: { stat: (path: string) => Promise<{ isDirectory(): boolean }> }
}

/** Never throws: anything other than an existing directory on macOS means unavailable. */
export async function detectICloudDrive(deps: ICloudDetectDeps = {}): Promise<ICloudDriveInfo> {
  const unavailable: ICloudDriveInfo = { available: false, path: null, label: ICLOUD_DRIVE_LABEL }
  if ((deps.platform ?? process.platform) !== 'darwin') return unavailable
  try {
    const home = (deps.homedir ?? osHomedir)()
    if (!home) return unavailable
    const path = posix.join(home, ICLOUD_DRIVE_RELATIVE_PATH)
    const info = await (deps.fs?.stat ?? fsStat)(path)
    return info.isDirectory() ? { available: true, path, label: ICLOUD_DRIVE_LABEL } : unavailable
  } catch {
    return unavailable
  }
}
