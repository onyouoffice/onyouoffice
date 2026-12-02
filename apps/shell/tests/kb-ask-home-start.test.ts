import { describe, expect, it } from 'vitest'
import {
  offersDocumentActions,
  restoreAskMessages,
  showsHomeStart,
  touchedDocuments,
} from '../src/renderer/src/KbAskPanel'

describe("Home's start screen", () => {
  it('shows for every empty Home conversation opened from Home or at launch', () => {
    expect(showsHomeStart(true, 0, false)).toBe(true)
  })

  it("gives the sidebar's New chat the conversation layout while it is still empty", () => {
    expect(showsHomeStart(true, 0, false, true)).toBe(false)
  })

  it('gives way to the thread once something is said, and never shows in the chat column', () => {
    expect(showsHomeStart(true, 2, false)).toBe(false)
    expect(showsHomeStart(true, 0, true)).toBe(false)
    expect(showsHomeStart(false, 0, false)).toBe(false)
  })
})

describe('save as buttons on answers that worked on documents', () => {
  it('know a stored answer touched documents from its stored activity', () => {
    const [plain, worked] = restoreAskMessages([
      { id: 'a1', role: 'assistant', text: 'Here is a list', ts: 1 },
      {
        id: 'a2',
        role: 'assistant',
        text: 'I opened it',
        ts: 2,
        tools: [{ name: 'open', summary: 'Plan.docx' }],
      },
    ] as never)
    expect(touchedDocuments(plain!)).toBe(false)
    expect(touchedDocuments(worked!)).toBe(true)
    expect(touchedDocuments({ toolNotes: [{ kind: 'work', label: 'Working', count: 1 }] })).toBe(
      true,
    )
  })
})

describe('document buttons under an answer', () => {
  it('show for long answers and for answers shaped like a document', () => {
    expect(offersDocumentActions('x'.repeat(200))).toBe(true)
    expect(offersDocumentActions('## Plan\nShip it')).toBe(true)
    expect(offersDocumentActions('Steps:\n- one\n- two')).toBe(true)
    expect(offersDocumentActions('1. one\n2. two')).toBe(true)
    expect(offersDocumentActions('| a | b |\n| - | - |')).toBe(true)
  })

  it('stay away from short plain replies', () => {
    expect(offersDocumentActions('Sure, it is 40k.')).toBe(false)
    expect(offersDocumentActions('#hashtag is not a heading')).toBe(false)
  })
})
