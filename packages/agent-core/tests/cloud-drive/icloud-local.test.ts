import { describe, expect, it, vi } from 'vitest'
import { detectICloudDrive, ICLOUD_DRIVE_LABEL } from '../../src/cloud-drive'

const dir = { isDirectory: () => true }
const file = { isDirectory: () => false }

describe('detectICloudDrive', () => {
  it('finds the iCloud Drive folder on macOS', async () => {
    const stat = vi.fn(async () => dir)
    const info = await detectICloudDrive({
      platform: 'darwin',
      homedir: () => '/Users/emma',
      fs: { stat },
    })
    expect(info).toEqual({
      available: true,
      path: '/Users/emma/Library/Mobile Documents/com~apple~CloudDocs',
      label: ICLOUD_DRIVE_LABEL,
    })
    expect(stat).toHaveBeenCalledWith('/Users/emma/Library/Mobile Documents/com~apple~CloudDocs')
    expect(info.label).toBe('iCloud Drive')
  })

  it('reports unavailable when the folder is missing', async () => {
    const stat = vi.fn(async () => {
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
    })
    const info = await detectICloudDrive({
      platform: 'darwin',
      homedir: () => '/Users/emma',
      fs: { stat },
    })
    expect(info).toEqual({ available: false, path: null, label: 'iCloud Drive' })
  })

  it('reports unavailable when the path is not a directory', async () => {
    const info = await detectICloudDrive({
      platform: 'darwin',
      homedir: () => '/Users/emma',
      fs: { stat: async () => file },
    })
    expect(info.available).toBe(false)
  })

  it('never looks on other platforms', async () => {
    const stat = vi.fn(async () => dir)
    for (const platform of ['win32', 'linux'] as const) {
      const info = await detectICloudDrive({ platform, homedir: () => '/home/emma', fs: { stat } })
      expect(info).toEqual({ available: false, path: null, label: 'iCloud Drive' })
    }
    expect(stat).not.toHaveBeenCalled()
  })

  it('does not throw when the home directory lookup fails', async () => {
    const info = await detectICloudDrive({
      platform: 'darwin',
      homedir: () => {
        throw new Error('no home')
      },
      fs: { stat: async () => dir },
    })
    expect(info.available).toBe(false)
  })
})
