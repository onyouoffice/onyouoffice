// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { OnyouProjectSummary, OnyouProjectsBridge } from '@genoffice/ui'
import type { FolderRoot } from '../src/shared/home-api'

/**
 * Home › Manage folders: one folder list (the sidebar tree's roots), each
 * folder turned on or off for chats. Turning on goes through main (consent);
 * turning off forgets the consent; removing takes the folder off the list.
 */

let root: Root
let container: HTMLDivElement

const ROOTS: FolderRoot[] = [
  {
    path: '/docs/Onyou Office',
    name: 'Onyou Office',
    usable: true,
    readable: true,
    removable: false,
  },
  { path: '/work/brief', name: 'brief', usable: true, readable: true, removable: true },
  { path: '/drive/gone', name: 'gone', usable: false, readable: false, removable: true },
]

function bridgeWith(projects: OnyouProjectSummary[]): OnyouProjectsBridge {
  return {
    list: vi.fn(async () => ({ projects, activeId: null })),
    setActive: vi.fn(async (id: string | null) => id),
    add: vi.fn(async () => null),
    remove: vi.fn(async () => true),
    enable: vi.fn(async () => 'new-id'),
    context: vi.fn(async () => {
      throw new Error('not used')
    }),
    files: vi.fn(async () => ({ files: [], truncated: false })),
    search: vi.fn(async () => []),
    read: vi.fn(async () => {
      throw new Error('not used')
    }),
    appendMemory: vi.fn(async () => ({ applied: false })),
    instructions: vi.fn(async () => ({ source: 'AGENTS.md', text: 'Be brief.' })),
    saveInstructions: vi.fn(async () => ({ source: 'AGENTS.md' })),
    memory: vi.fn(async () => ({ text: 'one\n\ntwo\n', notes: ['one', 'two'], limit: 4000 })),
    saveMemory: vi.fn(async (_id: string, text: string) => ({
      text,
      notes: text.split('\n\n').filter(Boolean),
      limit: 4000,
    })),
    fileSummary: vi.fn(async () => ({
      total: 3,
      byKind: { documents: 2, spreadsheets: 1, presentations: 0, pdf: 0, other: 0 },
      truncated: false,
      excluded: [{ rel: 'node_modules', isDir: true, reason: 'dependency' as const }],
      excludedMore: 0,
      hiddenFiles: 4,
    })),
    onChanged: () => () => {},
  }
}

const home = {
  folderRoots: vi.fn(async () => ROOTS),
  addFolderRoot: vi.fn(async () => null),
  removeFolderRoot: vi.fn(async () => undefined),
  revealPath: vi.fn(async () => undefined),
}

async function mount(bridge: OnyouProjectsBridge, onRootsChanged = vi.fn()) {
  window.onyouProjects = bridge
  ;(window as unknown as { aiOffice: typeof home }).aiOffice = home
  vi.resetModules()
  const { FoldersSection } = await import('../src/renderer/src/FoldersSection')
  await act(async () => root.render(createElement(FoldersSection, { lang: 'en', onRootsChanged })))
  await act(async () => {})
  await act(async () => {})
}

const cards = () => [...container.querySelectorAll<HTMLButtonElement>('.folders-card')]
const button = (text: string) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  )

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  for (const fn of Object.values(home)) fn.mockClear()
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  delete window.onyouProjects
  vi.unstubAllGlobals()
})

describe('Home › Manage folders', () => {
  it('lists every folder; only folders that are on carry the On badge', async () => {
    await mount(
      bridgeWith([
        { id: 'b', name: 'brief', path: '/work/brief/', available: true, consented: true },
      ]),
    )
    expect(cards().map((c) => c.querySelector('.folders-card-title')?.textContent)).toEqual([
      'Onyou Office',
      'brief',
      'gone',
    ])
    expect(cards().map((c) => c.querySelector('.folders-badge')?.textContent ?? '')).toEqual([
      '',
      'On',
      '',
    ])
    expect(cards()[0].textContent).toContain('Default save folder')
    expect(cards()[1].textContent).toContain('Has instructions')
    expect(cards()[2].textContent).toContain('Folder not found')
    expect(container.textContent).not.toMatch(/\bAI\b/)
  })

  it('turns a folder on through main and shows its instructions once on', async () => {
    const bridge = bridgeWith([])
    await mount(bridge)
    await act(async () => cards()[1].click())
    expect(container.textContent).toContain(
      'Turn this folder on to use instructions, memory and files.',
    )
    const sw = container.querySelector<HTMLButtonElement>('[role=switch]')!
    expect(sw.getAttribute('aria-checked')).toBe('false')
    await act(async () => sw.click())
    expect(bridge.enable).toHaveBeenCalledWith('/work/brief')
  })

  it('turns a folder off and removes it from the list without touching the default folder', async () => {
    const bridge = bridgeWith([
      { id: 'b', name: 'brief', path: '/work/brief', available: true, consented: true },
    ])
    const onRootsChanged = vi.fn()
    await mount(bridge, onRootsChanged)
    await act(async () => cards()[1].click())
    await act(async () => {})
    expect(container.querySelector('textarea')?.value).toBe('Be brief.')
    await act(async () => container.querySelector<HTMLButtonElement>('[role=switch]')!.click())
    expect(bridge.remove).toHaveBeenCalledWith('b')

    await act(async () => button('Remove from list')!.click())
    await act(async () => {})
    expect(home.removeFolderRoot).toHaveBeenCalledWith('/work/brief')
    expect(onRootsChanged).toHaveBeenCalled()

    await act(async () => cards()[0].click())
    expect(button('Remove from list')).toBeUndefined()
  })

  it('memory tab deletes one note against the file it read; files tab explains what is skipped', async () => {
    const bridge = bridgeWith([
      { id: 'b', name: 'brief', path: '/work/brief', available: true, consented: true },
    ])
    await mount(bridge)
    await act(async () => cards()[1].click())
    await act(async () => button('Memory')!.click())
    await act(async () => {})
    expect(container.textContent).toContain('Notes: 2')
    await act(async () => button('Delete')!.click())
    await act(async () => {})
    expect(bridge.saveMemory).toHaveBeenCalledWith('b', 'two', 'one\n\ntwo\n')
    expect(button('Undo')).toBeDefined()

    await act(async () => button('Files')!.click())
    await act(async () => {})
    expect(container.textContent).toContain('Files chats can see: 3')
    expect(container.textContent).toContain('Documents 2 · Spreadsheets 1')
    expect(container.textContent).toContain('4 hidden files')
    expect(container.textContent).toContain('node_modules/')
    expect(container.textContent).toContain('dependency folder')
  })
})
