import { describe, expect, it } from 'vitest'
import {
  DOCUMENT_ACTION_KINDS,
  offersDocumentActions,
  restoreAskMessages,
  scopeKbToProject,
  selectedProjectRoot,
  showsHomeStart,
  touchedDocuments,
} from '../src/renderer/src/KbAskPanel'
import { CHAT_HOME_STRINGS, documentActionFor } from '../src/renderer/src/strings-chat-home'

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

describe("Home's quick-create bar", () => {
  it('has its label in English and Korean', () => {
    expect(CHAT_HOME_STRINGS.en.quickCreate).toBe('Quick create')
    expect(CHAT_HOME_STRINGS.ko.quickCreate).toBe('바로 만들기')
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

describe("an answer's five document formats", () => {
  it('offers Word, sheet, slides, Markdown and HTML, in that order', () => {
    expect([...DOCUMENT_ACTION_KINDS]).toEqual(['docx', 'xlsx', 'pptx', 'md', 'html'])
  })

  it('has a label and a follow-up for every format in English and Korean', () => {
    for (const lang of ['en', 'ko'] as const) {
      for (const kind of DOCUMENT_ACTION_KINDS) {
        const action = CHAT_HOME_STRINGS[lang].documentActions?.[kind]
        expect(action?.label, `${lang}.${kind}`).toBeTruthy()
        expect(action?.prompt, `${lang}.${kind}`).toBeTruthy()
      }
    }
    expect(documentActionFor('en', 'md')).toEqual({
      label: 'Make Markdown',
      prompt: 'Turn your previous answer into a Markdown note.',
    })
    expect(documentActionFor('en', 'html')).toEqual({
      label: 'Make an HTML page',
      prompt: 'Turn your previous answer into an HTML web page.',
    })
    expect(documentActionFor('ko', 'md')).toEqual({
      label: 'Markdown으로 만들기',
      prompt: '방금 답변을 Markdown 문서로 만들어 줘.',
    })
    expect(documentActionFor('ko', 'html')).toEqual({
      label: 'HTML로 만들기',
      prompt: '방금 답변을 HTML 웹페이지로 만들어 줘.',
    })
  })

  it('falls back to English for a language without its own buttons', () => {
    const other = Object.keys(CHAT_HOME_STRINGS).find(
      (lang) => !CHAT_HOME_STRINGS[lang as keyof typeof CHAT_HOME_STRINGS].documentActions,
    ) as keyof typeof CHAT_HOME_STRINGS | undefined
    if (!other) return
    for (const kind of DOCUMENT_ACTION_KINDS)
      expect(documentActionFor(other, kind)).toEqual(CHAT_HOME_STRINGS.en.documentActions![kind])
  })
})

describe('starred files in a project conversation', () => {
  const starred = [
    { path: '/Users/a/Acme/brief.docx' },
    { path: '/Users/a/Acme/notes/plan.md' },
    { path: '/Users/a/Acme-old/brief.docx' },
    { path: '/Users/a/Other/budget.xlsx' },
  ]

  it('keeps every starred file while no project folder is selected', () => {
    expect(scopeKbToProject(starred, null)).toEqual(starred)
  })

  it('offers no starred file once a project folder is selected, even one inside it', () => {
    // a starred path inside the folder may be a symlink to a file outside it;
    // the project skill reads the folder itself on real paths
    expect(scopeKbToProject(starred, '/Users/a/Acme')).toEqual([])
    expect(scopeKbToProject(starred, 'C:\\Work\\Acme')).toEqual([])
  })

  it('keeps none while a selected project folder is unavailable', () => {
    expect(scopeKbToProject(starred, '')).toEqual([])
  })

  it('reads the selected folder from the projects store', () => {
    expect(selectedProjectRoot({ activeId: null, context: null })).toBeNull()
    expect(
      selectedProjectRoot({ activeId: 'p1', context: { id: 'p1', root: '/Users/a/Acme' } }),
    ).toBe('/Users/a/Acme')
    expect(selectedProjectRoot({ activeId: 'p1', context: null })).toBe('')
    expect(selectedProjectRoot({ activeId: 'p2', context: { id: 'p1', root: '/x' } })).toBe('')
  })
})
