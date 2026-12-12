import { describe, expect, it } from 'vitest'
import { briefPrompt, openDocuments, titleStem } from '../src/main/home-open-documents'
import { INITIAL_PROMPT_MAX_CHARS } from '../src/shared/initial-prompt-api'

function deps(fail: string[] = [], splitOk = true, onScreen?: string) {
  const opened: Array<{ kind: string; prompt: string; stem?: string }> = []
  const splits: Array<[string, string]> = []
  const anchorReads: number[] = []
  let next = 1
  return {
    opened,
    splits,
    anchorReads,
    deps: {
      besideAnchorId: () => {
        // how many tabs had opened when the anchor was read
        anchorReads.push(opened.length)
        return onScreen
      },
      openWithPrompt: async (kind: string, prompt: string, stem?: string) => {
        opened.push({ kind, prompt, stem })
        if (fail.includes(kind)) return undefined
        return `t${next++}`
      },
      splitPair: (left: string, right: string) => {
        splits.push([left, right])
        return splitOk
      },
    },
  }
}

const plan = { kind: 'docx', title: 'Trip plan', brief: 'Plan a 3-day school trip' }
const budget = { kind: 'xlsx', title: 'Trip budget', brief: 'Budget for 30 pupils' }

describe('openDocuments', () => {
  it('opens each new document under the name the chat asked for', async () => {
    const d = deps()
    await openDocuments(
      { documents: [{ kind: 'xlsx', title: '팀 주간 회의 안건', brief: '안건 3개' }, plan] },
      d.deps,
    )
    expect(d.opened.map((o) => o.stem)).toEqual(['팀 주간 회의 안건', 'Trip plan'])
  })

  it('turns a title into a file name, or none when it cannot be one', () => {
    expect(titleStem('Q3 budget.xlsx', 'xlsx')).toBe('Q3 budget')
    expect(titleStem('  Weekly   notes ', 'docx')).toBe('Weekly notes')
    expect(titleStem('a/b', 'xlsx')).toBeUndefined()
    expect(titleStem('   ', 'pptx')).toBeUndefined()
  })

  it('opens each document with its brief and splits the pair, first on the left', async () => {
    const d = deps()
    const result = await openDocuments({ documents: [plan, budget], split: true }, d.deps)
    expect(result).toEqual({ opened: 2, split: true })
    expect(d.opened.map((o) => o.kind)).toEqual(['docx', 'xlsx'])
    expect(d.opened[0]!.prompt).toBe('Trip plan\n\nPlan a 3-day school trip')
    expect(d.splits).toEqual([['t1', 't2']])
  })

  it('does not split one document, or a pair the caller asked to keep apart', async () => {
    const one = deps()
    expect(await openDocuments({ documents: [plan], split: true }, one.deps)).toEqual({
      opened: 1,
      split: false,
    })
    const apart = deps()
    await openDocuments({ documents: [plan, budget], split: false }, apart.deps)
    expect(one.splits).toEqual([])
    expect(apart.splits).toEqual([])
  })

  it('opens one document beside the document on screen, read before opening', async () => {
    const d = deps([], true, 'word')
    const result = await openDocuments({ documents: [budget], beside: true }, d.deps)
    expect(result).toEqual({ opened: 1, split: true })
    expect(d.anchorReads).toEqual([0])
    expect(d.splits).toEqual([['word', 't1']])
  })

  it('opens one document alone without beside, with nothing on screen, or when refused', async () => {
    const plain = deps([], true, 'word')
    expect(await openDocuments({ documents: [budget] }, plain.deps)).toEqual({
      opened: 1,
      split: false,
    })
    expect(plain.anchorReads).toEqual([])
    expect(plain.splits).toEqual([])
    const home = deps([], true, undefined)
    expect(await openDocuments({ documents: [budget], beside: true }, home.deps)).toEqual({
      opened: 1,
      split: false,
    })
    expect(home.splits).toEqual([])
    const failed = deps(['xlsx'], true, 'word')
    expect(await openDocuments({ documents: [budget], beside: true }, failed.deps)).toEqual({
      opened: 0,
      split: false,
    })
    expect(failed.splits).toEqual([])
    const refused = deps([], false, 'word')
    expect(await openDocuments({ documents: [budget], beside: true }, refused.deps)).toEqual({
      opened: 1,
      split: false,
    })
  })

  it('keeps two documents paired with each other even with beside', async () => {
    const d = deps([], true, 'word')
    await openDocuments({ documents: [plan, budget], beside: true }, d.deps)
    expect(d.anchorReads).toEqual([])
    expect(d.splits).toEqual([['t1', 't2']])
  })

  it('reports a partial open and a refused split', async () => {
    const partial = deps(['xlsx'])
    expect(await openDocuments({ documents: [plan, budget] }, partial.deps)).toEqual({
      failedIndices: [1],
      opened: 1,
      split: false,
    })
    expect(partial.splits).toEqual([])
    const refused = deps([], false)
    expect(await openDocuments({ documents: [plan, budget] }, refused.deps)).toEqual({
      opened: 2,
      split: false,
    })
  })

  it('pairs the first two opened documents even when the middle tab fails', async () => {
    const slides = { kind: 'pptx', title: '발표', brief: '30명' }
    for (const fail of [[], ['xlsx']]) {
      const d = deps(fail)
      const result = await openDocuments({ documents: [plan, budget, slides], split: true }, d.deps)
      expect(d.opened.map((o) => o.kind)).toEqual(['docx', 'xlsx', 'pptx'])
      expect(d.splits).toEqual([['t1', 't2']])
      expect(result.opened).toBe(3 - fail.length)
      expect(result.failedIndices).toEqual(fail.length ? [1] : undefined)
    }
  })

  it('rejects an invalid request before opening anything', async () => {
    const d = deps()
    await expect(
      openDocuments({ documents: [{ kind: 'exe', brief: 'x' }] }, d.deps),
    ).rejects.toThrow()
    await expect(openDocuments(null, d.deps)).rejects.toThrow()
    expect(d.opened).toEqual([])
  })

  it('keeps the hand-off within the initial prompt cap', () => {
    const long = briefPrompt({
      kind: 'docx',
      title: 'T',
      brief: 'x'.repeat(INITIAL_PROMPT_MAX_CHARS),
    })
    expect(long).toBe('x'.repeat(INITIAL_PROMPT_MAX_CHARS))
  })
})
