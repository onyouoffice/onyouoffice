import { describe, expect, it } from 'vitest'

import type { ChatMessage, ChatMeta, ProjectApi } from '@genoffice/project-store'

import {
  claimThread,
  firstQuestionOf,
  listThreads,
  panelThreads,
  restoreAskMessages,
  storedAncestor,
  type AskMessage,
} from '../src/renderer/src/KbAskPanel'

function stored(over: Partial<ChatMessage> = {}): ChatMessage {
  return {
    projectId: 'default',
    chatId: 'kb-ask',
    role: 'user',
    text: 'who is in the photograph',
    ts: '2026-10-16T09:00:00.000Z',
    seq: 0,
    ...over,
  }
}

describe('restoring a stored knowledge-base thread', () => {
  it('keeps the turns in order with their role and text', () => {
    const restored = restoreAskMessages([
      stored({ role: 'user', text: 'first question', seq: 0 }),
      stored({ role: 'assistant', text: 'first answer', seq: 1 }),
      stored({ role: 'user', text: 'second question', seq: 2 }),
    ])
    // a transcript written before branching existed reads as one chain
    expect(restored).toEqual([
      {
        id: 's0',
        parentId: null,
        role: 'user',
        text: 'first question',
        toolNotes: [],
        artifacts: [],
      },
      {
        id: 's1',
        parentId: 's0',
        role: 'assistant',
        text: 'first answer',
        toolNotes: [],
        artifacts: [],
      },
      {
        id: 's2',
        parentId: 's1',
        role: 'user',
        text: 'second question',
        toolNotes: [],
        artifacts: [],
      },
    ])
  })

  it('drops a role the panel cannot render', () => {
    // The store types role as user|assistant, but the JSONL on disk is not
    // ours to trust: an unreadable turn is skipped, not shown as a blank one.
    const restored = restoreAskMessages([
      stored({ role: 'user', text: 'kept', seq: 0 }),
      stored({ role: 'system', text: 'dropped', seq: 1 } as Partial<ChatMessage>),
    ])
    expect(restored).toEqual([
      { id: 's0', parentId: null, role: 'user', text: 'kept', toolNotes: [], artifacts: [] },
    ])
  })

  it('restores no badges, because a stored turn has none', () => {
    // The badges, token chip and save outcome are this session's state; a
    // turn read back from disk has none of them, and inventing them would
    // show a search or a saved file that did not happen here.
    const restored = restoreAskMessages([
      stored({
        role: 'assistant',
        text: 'an answer',
        seq: 0,
        tools: [{ name: 'kb_search', summary: 'searched 3 files' }],
      }),
    ])
    expect(restored[0]?.toolNotes).toEqual([])
    expect(Object.keys(restored[0] ?? {}).sort()).toEqual([
      'artifacts',
      'id',
      'parentId',
      'role',
      'text',
      'toolNotes',
    ])
  })

  it('is empty for an empty transcript', () => {
    expect(restoreAskMessages([])).toEqual([])
  })

  it('keeps the links of an edited question, both versions under one parent', () => {
    const restored = restoreAskMessages([
      stored({ role: 'user', text: 'v1', seq: 0, id: 'q1', parentId: null }),
      stored({ role: 'assistant', text: 'a1', seq: 1, id: 'a1', parentId: 'q1' }),
      stored({ role: 'user', text: 'v2', seq: 2, id: 'q2', parentId: null }),
      stored({ role: 'assistant', text: 'a2', seq: 3, id: 'a2', parentId: 'q2' }),
    ])
    expect(restored.map((m) => [m.id, m.parentId])).toEqual([
      ['q1', null],
      ['a1', 'q1'],
      ['q2', null],
      ['a2', 'q2'],
    ])
  })
})

/** A project-store that answers, and records what it was asked. */
function recorder(storedMessages: ChatMessage[] = []) {
  const calls: Array<{ method: string; args: unknown }> = []
  const api = {
    resolveChat: async (args: unknown) => {
      calls.push({ method: 'resolveChat', args })
      return { projectId: 'default', chatId: 'kb-ask' }
    },
    appendChat: async (args: unknown) => {
      calls.push({ method: 'appendChat', args })
    },
    loadChat: async (args: unknown) => {
      calls.push({ method: 'loadChat', args })
      return storedMessages
    },
    rebindChat: async (args: unknown) => {
      calls.push({ method: 'rebindChat', args })
      return { projectId: 'default', chatId: 'kb-ask' }
    },
  } as unknown as ProjectApi
  return { api, calls }
}

describe('claiming the panel thread', () => {
  it('asks for a file-less chat under the fixed id, not a fresh one', async () => {
    // The store takes a file-less caller's id verbatim, so a constant is what
    // makes the next launch find this thread again.
    const { api, calls } = recorder([stored({ role: 'user', text: 'older question' })])
    const shown: AskMessage[][] = []
    await claimThread(
      api,
      'kb-ask',
      [],
      (m) => shown.push(m),
      () => true,
    )

    expect(calls[0]).toEqual({
      method: 'resolveChat',
      args: { filePath: null, tempChatId: 'kb-ask' },
    })
    expect(shown[0]).toEqual([
      {
        id: 's0',
        parentId: null,
        role: 'user',
        text: 'older question',
        toolNotes: [],
        artifacts: [],
      },
    ])
  })

  it('writes the turns asked before the ids landed, after reading back, and drains them', async () => {
    const { api, calls } = recorder([])
    const queued = [
      { role: 'user' as const, text: 'first' },
      { role: 'assistant' as const, text: 'first answer' },
    ]
    await claimThread(
      api,
      'kb-ask',
      queued,
      () => undefined,
      () => true,
    )
    expect(calls.map((c) => c.method)).toEqual([
      'resolveChat',
      'loadChat',
      'appendChat',
      'appendChat',
    ])
    expect(queued).toEqual([])
    expect(calls[2]?.args).toEqual({
      projectId: 'default',
      chatId: 'kb-ask',
      role: 'user',
      text: 'first',
    })
  })

  it('shows nothing when the panel was torn down mid-flight', async () => {
    const { api } = recorder([stored({ text: 'too late to show' })])
    const shown: AskMessage[][] = []
    await claimThread(
      api,
      'kb-ask',
      [],
      (m) => shown.push(m),
      () => false,
    )
    expect(shown).toEqual([])
  })

  it('returns the ids so the panel can write the turns that come next', async () => {
    const { api } = recorder([])
    await expect(
      claimThread(
        api,
        'kb-ask',
        [],
        () => undefined,
        () => true,
      ),
    ).resolves.toEqual({
      projectId: 'default',
      chatId: 'kb-ask',
    })
  })
})

describe('listing the stored threads', () => {
  const meta = (chatId: string, updatedAt: string): ChatMeta => ({
    chatId,
    updatedAt,
    approxCount: 4,
  })

  it('puts the most recent conversation on top', () => {
    const listed = listThreads(
      [meta('old', '2026-10-15T09:00:00.000Z'), meta('new', '2026-10-17T09:00:00.000Z')],
      () => undefined,
    )
    expect(listed.map((t) => t.chatId)).toEqual(['new', 'old'])
  })

  it('labels a conversation by its own first question', () => {
    const first: Record<string, string> = {
      a: 'who is in the photograph',
      b: 'what did the letter say',
    }
    const listed = listThreads(
      [meta('a', '2026-10-17T09:00:00.000Z'), meta('b', '2026-10-16T09:00:00.000Z')],
      (chatId) => first[chatId],
    )
    expect(listed.map((t) => t.label)).toEqual([
      'who is in the photograph',
      'what did the letter say',
    ])
  })

  it('collapses a question that wrapped and truncates a long one', () => {
    expect(
      listThreads([meta('a', '2026-10-17T09:00:00.000Z')], () => 'a\n\n  b   c')[0]?.label,
    ).toBe('a b c')
    const long = 'x'.repeat(200)
    expect(listThreads([meta('a', '2026-10-17T09:00:00.000Z')], () => long)[0]?.label).toHaveLength(
      60,
    )
  })

  it('falls back to the id when a conversation has no question to name it by', () => {
    // An empty thread, or one whose read failed: the id is unique and
    // copyable, which a blank row would not be.
    expect(
      listThreads([meta('kb-ask-1731', '2026-10-17T09:00:00.000Z')], () => undefined)[0]?.label,
    ).toBe('kb-ask-1731')
    expect(
      listThreads([meta('kb-ask-1731', '2026-10-17T09:00:00.000Z')], () => '   ')[0]?.label,
    ).toBe('kb-ask-1731')
  })

  it('is empty when nothing was ever asked', () => {
    expect(listThreads([], () => 'anything')).toEqual([])
  })
})

describe('naming a conversation by its first question', () => {
  it('takes the first user turn, not the first turn of any kind', () => {
    expect(
      firstQuestionOf([
        stored({ role: 'assistant', text: 'an answer that came first', seq: 0 }),
        stored({ role: 'user', text: 'the actual question', seq: 1 }),
      ]),
    ).toBe('the actual question')
  })

  it('is undefined when the thread opens with answers', () => {
    expect(
      firstQuestionOf([stored({ role: 'assistant', text: 'orphan answer', seq: 0 })]),
    ).toBeUndefined()
    expect(firstQuestionOf([])).toBeUndefined()
  })
})

describe('choosing which conversations the panel lists', () => {
  const meta = (chatId: string): ChatMeta => ({
    chatId,
    updatedAt: '2026-10-17T09:00:00.000Z',
    approxCount: 4,
  })

  it('keeps the home thread and the threads a new conversation started', () => {
    expect(
      panelThreads([meta('kb-ask'), meta('kb-ask-1731'), meta('kb-ask-1732')]).map((m) => m.chatId),
    ).toEqual(['kb-ask', 'kb-ask-1731', 'kb-ask-1732'])
  })

  it("never lists another document's AI history, however many are stored", () => {
    // Unsaved editor documents write into the same default project; a
    // list that showed them would offer deleting their transcripts from a
    // panel that has nothing to do with them.
    const listed = panelThreads([
      meta('kb-ask'),
      meta('unsaved-1728000000000'),
      meta('a1b2c3d4e5f6a7b8'),
      meta('kb-asks'),
      meta('ask-kb-ask'),
    ])
    expect(listed.map((m) => m.chatId)).toEqual(['kb-ask'])
  })
})

describe('reopening the branch the reader chose', () => {
  it('passes the stored leaf along with the turns', async () => {
    const { api } = recorder([stored({ text: 'q', seq: 0, id: 'q1', parentId: null })])
    ;(api as { getChatState?: unknown }).getChatState = async () => ({ leafId: 'q1' })
    const leaves: Array<string | null> = []
    await claimThread(
      api,
      'kb-ask',
      [],
      (_m, leaf) => leaves.push(leaf),
      () => true,
    )
    expect(leaves).toEqual(['q1'])
  })

  it('opens on the newest branch when the store keeps no choice', async () => {
    const { api } = recorder([stored({ text: 'q', seq: 0 })])
    const leaves: Array<string | null> = []
    await claimThread(
      api,
      'kb-ask',
      [],
      (_m, leaf) => leaves.push(leaf),
      () => true,
    )
    expect(leaves).toEqual([null])
  })
})

describe('naming a listed thread', () => {
  it('prefers the name the reader gave it', () => {
    const listed = listThreads(
      [{ chatId: 'a', updatedAt: '2026-10-17T09:00:00.000Z', approxCount: 2, title: 'Trip' }],
      () => 'where should we go in spring',
    )
    expect(listed[0]).toMatchObject({ label: 'Trip', title: 'Trip' })
  })
})

describe('claiming the thread the panel switched to', () => {
  it('resolves the activated id, not the home thread', async () => {
    // A chip click or a new conversation changes the id; if the claim still
    // asked for the home thread, every turn would land in `kb-ask` no matter
    // which conversation was on screen.
    const { api, calls } = recorder([])
    await claimThread(
      api,
      'kb-ask-1731',
      [],
      () => undefined,
      () => true,
    )
    expect(calls[0]).toEqual({
      method: 'resolveChat',
      args: { filePath: null, tempChatId: 'kb-ask-1731' },
    })
  })
})

describe('the stored parent of a question', () => {
  it('skips an answer that was never written', () => {
    const all = [
      { id: 'q1', parentId: null },
      { id: 'a1', parentId: 'q1', unstored: true },
    ]
    expect(storedAncestor(all, 'a1')).toBe('q1')
    expect(storedAncestor(all, 'q1')).toBe('q1')
    expect(storedAncestor(all, null)).toBeNull()
  })

  it('so a follow-up after a failed answer restores as one chain', () => {
    const restored = restoreAskMessages([
      stored({ role: 'user', text: 'q1', seq: 0, id: 'q1', parentId: null }),
      stored({ role: 'user', text: 'q2', seq: 1, id: 'q2', parentId: 'q1' }),
      stored({ role: 'assistant', text: 'a2', seq: 2, id: 'a2', parentId: 'q2' }),
    ])
    expect(restored.map((m) => [m.id, m.parentId])).toEqual([
      ['q1', null],
      ['q2', 'q1'],
      ['a2', 'q2'],
    ])
  })
})
