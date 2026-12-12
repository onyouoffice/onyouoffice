import { describe, expect, it } from 'vitest'
import { hasOpenModal, OPEN_MODAL_SELECTOR } from '../src/open-modal'

describe('hasOpenModal', () => {
  it('asks the root for an open modal (aria-modal or an open <dialog>)', () => {
    const asked: string[] = []
    const root = (found: boolean) => ({
      querySelector: (selector: string) => {
        asked.push(selector)
        return (found ? {} : null) as Element | null
      },
    })
    expect(hasOpenModal(root(true))).toBe(true)
    expect(hasOpenModal(root(false))).toBe(false)
    expect(asked).toEqual([OPEN_MODAL_SELECTOR, OPEN_MODAL_SELECTOR])
    expect(OPEN_MODAL_SELECTOR).toContain('[aria-modal="true"]')
  })

  it('is false with no document (node, tests)', () => {
    expect(hasOpenModal(undefined)).toBe(false)
  })
})
