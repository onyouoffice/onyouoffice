// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { ChatReview, reviewCandidates } from '../src/renderer/src/ChatReview'
import type { TabSummary } from '../src/shared/tabs-api'

const tabs: TabSummary[] = (
  ['docs', 'sheets', 'slides', 'pdf', 'docs', 'markdown', 'html', 'help', 'home'] as const
).map((kind, i) => ({
  id: String(i),
  kind,
  title: kind,
  chat: 'a',
  active: i === 0,
  closable: true,
  dormant: i === 4,
}))
it('scopes live editors to the most recent conversation that edited them', () => {
  const edited = new Map([['0', 'b']])
  expect(reviewCandidates(tabs, 'a', edited).map((t) => t.id)).toEqual(['1', '2', '3', '5', '6'])
  expect(reviewCandidates(tabs, 'b', edited)).toEqual([tabs[0]])
})
it('shows only unsaved files and keeps a cancelled save available for review', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const onOpened = vi.fn()
  const api = {
    list: async () => tabs,
    onChanged: () => () => {},
    reviewDirty: vi.fn(async () => ['0', '2']),
    reviewSave: vi.fn(async () => {}),
    reviewDiscard: vi.fn(async () => false),
    activate: vi.fn(async () => {}),
    close: vi.fn(),
  }
  vi.stubGlobal('aiOfficeTabs', api)
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    const render = async (busy: boolean) =>
      act(async () =>
        root.render(createElement(ChatReview, { chat: 'a', edited: new Map(), busy, onOpened })),
      )
    await render(false)
    expect(api.reviewDirty).toHaveBeenCalledWith(['0', '1', '2', '3', '5', '6'])
    const buttons = () => Array.from(container.querySelectorAll('button'))
    expect(container.querySelectorAll('.kb-review-open')).toHaveLength(1)
    expect(buttons()[4]!.querySelector('.kb-review-open')?.textContent).toBe('Open')
    expect(buttons()).toHaveLength(6)
    await act(async () => buttons()[1]!.click())
    expect(api.reviewSave).toHaveBeenCalledWith('0')
    expect(buttons()).toHaveLength(6)
    await act(async () => buttons()[2]!.click())
    expect(api.reviewDiscard).toHaveBeenCalledWith('0')
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    api.reviewDiscard.mockResolvedValue(true)
    await act(async () => buttons()[2]!.click())
    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(buttons()).toHaveLength(5)
    await act(async () => buttons()[3]!.click())
    expect(onOpened).toHaveBeenCalledOnce()
    expect(api.activate).toHaveBeenCalledWith('2')
    buttons()[4]!.click()
    expect(api.close).toHaveBeenCalledWith('2')
    await render(true)
    expect(buttons()[1]!.disabled).toBe(true)
    expect(buttons()[5]!.disabled).toBe(true)
    api.reviewDirty.mockResolvedValue([])
    await render(false)
    expect(buttons()).toHaveLength(0)
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})

it('shows a restored link only in its own chat until another conversation edits it', () => {
  const restored = { ...tabs[0]!, linkedChat: 'restored' }
  expect(reviewCandidates([restored], 'restored', new Map())).toEqual([restored])
  expect(reviewCandidates([restored], 'a', new Map())).toEqual([])
  expect(reviewCandidates([restored], 'restored', new Map([['0', 'new']]))).toEqual([])
  expect(reviewCandidates([{ ...restored, dormant: true }], 'restored', new Map())).toEqual([])
})
