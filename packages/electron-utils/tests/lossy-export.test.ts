import { describe, expect, it, vi } from 'vitest'
import {
  confirmLossyExport,
  confirmLossyOpen,
  convertedCopyPath,
  droppedTotal,
  type LossyExportDialog,
} from '../src/lossy-export'

function fakeDialog(response: number) {
  const calls: Array<{ message: string; detail: string }> = []
  const dialog = {
    showMessageBox: vi.fn(async (...args: unknown[]) => {
      const options = args[args.length - 1] as { message: string; detail: string }
      calls.push(options)
      return { response, checkboxChecked: false }
    }),
  } as unknown as LossyExportDialog
  return { dialog, calls }
}

describe('lossy export policy', () => {
  it('asks nothing when nothing is lost and there is no password', async () => {
    const { dialog, calls } = fakeDialog(1)
    expect(await confirmLossyExport(dialog, null, 'en', { ext: 'odt', dropped: [] })).toBe(true)
    expect(calls).toEqual([])
  })

  it('says how much is left out; cancel means do not write', async () => {
    const { dialog, calls } = fakeDialog(1)
    const ok = await confirmLossyExport(dialog, null, 'ko', {
      ext: 'odt',
      dropped: [
        { what: 'footnotes', count: 1 },
        { what: 'headers-footers', count: 1 },
      ],
    })
    expect(ok).toBe(false)
    expect(calls[0]!.message).toBe('.odt 사본으로 저장할까요?')
    expect(calls[0]!.detail).toContain('2개 항목')
  })

  it('warns that a password-protected document is copied without its password', async () => {
    const { dialog, calls } = fakeDialog(0)
    expect(
      await confirmLossyExport(dialog, null, 'en', { ext: 'ods', passwordProtected: true }),
    ).toBe(true)
    expect(calls[0]!.detail).toBe('The copy has no password, so anyone with the file can open it.')
  })

  it('confirms opening a lossy conversion only when something was dropped', async () => {
    const quiet = fakeDialog(1)
    expect(await confirmLossyOpen(quiet.dialog, null, 'en', [])).toBe(true)
    const lossy = fakeDialog(1)
    expect(
      await confirmLossyOpen(lossy.dialog, null, 'en', [{ what: 'footnotes', count: 3 }]),
    ).toBe(false)
    expect(lossy.calls[0]!.detail).toContain('3 items')
  })

  it('never suggests the original file for a converted copy', () => {
    expect(convertedCopyPath('/a/Report.odt', 'en')).toBe('/a/Report (converted).odt')
    expect(convertedCopyPath('/a/Letter.ott', 'ko', 'odt')).toBe('/a/Letter (변환됨).odt')
    expect(
      droppedTotal([
        { what: 'x', count: 2 },
        { what: 'y', count: 3 },
      ]),
    ).toBe(5)
  })
})
