import { expect, it } from 'vitest'
import { hwpLossDetail } from '../src/main/hwp-loss'
import { confirmLossyOpen } from '../../../packages/electron-utils/src/lossy-export'

it('lets the user cancel after the actual HWP conversion loss is known', async () => {
  const dropped = [
    { what: 'equations', count: 2 },
    { what: 'footnotes', count: 1 },
    { what: 'images', count: 0 },
  ]
  const detail = hwpLossDetail('ko', dropped)
  expect(detail).toBe('수식 2 · 각주 1')
  let shown = ''
  const dialog = {
    showMessageBox: async (options: { detail?: string }) => {
      shown = options.detail ?? ''
      return { response: 1, checkboxChecked: false }
    },
  }
  expect(
    await confirmLossyOpen(
      dialog as Parameters<typeof confirmLossyOpen>[0],
      null,
      'ko',
      dropped,
      detail,
    ),
  ).toBe(false)
  expect(shown).toContain(detail)
  expect(shown).toContain('3')
  expect(hwpLossDetail('en', [{ what: 'unknown', count: 1 }])).toBe('Other 1')
})
