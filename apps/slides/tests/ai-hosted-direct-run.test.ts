import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RenderSlide } from '@genoffice/pptx-render'
import { HAND_BACK_TOOL, createHandBackSkill } from '@genoffice/agent-core'
import {
  createHostedRunGate,
  type HostedRunGate,
  type HostedRunOutcome,
  type HostedRunRequest,
  type HostedRunSource,
} from '@genoffice/ui'
import { createSlidesSkill, type DeckAccess } from '../src/renderer/ai/slides-skill'
import {
  PANEL_RUN_CONTEXT,
  directRunContext,
  runContextSwitchResets,
} from '../src/renderer/ai/run-context'

const slide = { widthPx: 1280, heightPx: 720, scale: 1, nodes: [] } as unknown as RenderSlide

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/** a shell that offers one direct request, and a runner that records how it was started */
async function startDirect(thread = 'kb-ask-1') {
  const queue: HostedRunRequest[] = [
    { requestId: 'r1', instruction: 'tighten slide 2', direct: true, thread },
  ]
  const reports: HostedRunOutcome[] = []
  const hooks: { available?: () => void } = {}
  const source: HostedRunSource = {
    takeHostedRun: async () => queue.shift() ?? null,
    onHostedRunAvailable: (handler) => {
      hooks.available = handler
      return () => delete hooks.available
    },
    reportHostedRun: (outcome) => reports.push(outcome),
  }
  const started: Array<{ instruction: string; request?: { direct: boolean; thread?: string } }> = []
  const runner = { idle: true, cancels: 0 }
  const gate = createHostedRunGate(source, { settleMs: 0, pollMs: 1 })
  gate.setRunner({
    canStart: () => runner.idle,
    start: (instruction, request) => {
      started.push({ instruction, ...(request ? { request } : {}) })
      runner.idle = false
      return true
    },
    cancel: () => {
      runner.cancels++
    },
  })
  hooks.available?.()
  await flush()
  expect(gate.direct).toBe(true)
  return { gate, reports, started, runner }
}

/** the deck access AiPanel builds, with its side-effect hook wired to the gate */
const accessFor = (gate: HostedRunGate, over: Partial<DeckAccess> = {}): DeckAccess =>
  ({
    getSlides: () => [slide],
    getCurrent: () => 0,
    getSelectedIds: () => [],
    applySlide: () => {},
    applyDeck: () => {},
    noteSideEffect: () => gate.noteSideEffect(),
    fitWidthPx: 1280,
    ...over,
  }) as unknown as DeckAccess

/** one tool call as the loop runs it: a throw becomes an error result, then noteTool */
async function runCounted(
  gate: HostedRunGate,
  access: DeckAccess,
  name: string,
  input: Record<string, unknown>,
) {
  let execution: { output: string; isError?: boolean; mutated?: boolean; sideEffect?: boolean }
  try {
    execution = await createSlidesSkill(access).executeTool!({ id: name, name, input } as never)
  } catch (e) {
    execution = { output: String(e), isError: true }
  }
  gate.noteTool(execution)
  return execution
}

const handBackSkill = (gate: HostedRunGate) =>
  createHandBackSkill({
    active: () => gate.direct,
    handBack: (reason) => gate.handBack(reason),
  })

beforeEach(() => {
  ;(globalThis as any).window = { slidesApi: {} }
})

describe('slides run context', () => {
  const a = directRunContext('kb-ask-1')
  const b = directRunContext('kb-ask-2')

  it('keeps one conversation going and starts fresh across conversations', () => {
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, PANEL_RUN_CONTEXT)).toBe(false)
    expect(runContextSwitchResets(a, a)).toBe(false)
    expect(runContextSwitchResets(a, b)).toBe(true)
    expect(runContextSwitchResets(PANEL_RUN_CONTEXT, a)).toBe(true)
    expect(runContextSwitchResets(a, PANEL_RUN_CONTEXT)).toBe(true)
    expect(runContextSwitchResets(directRunContext(undefined), a)).toBe(true)
  })

  it('the runner hears the conversation a direct request was typed in', async () => {
    const { started } = await startDirect('kb-ask-9')
    expect(started).toEqual([
      { instruction: 'tighten slide 2', request: { direct: true, thread: 'kb-ask-9' } },
    ])
  })
})

describe('slides direct run: hand_back_to_chat', () => {
  it('offers the tool only while a direct run is in flight', async () => {
    expect(handBackSkill(createHostedRunGate(undefined)).tools).toEqual([])
    const { gate } = await startDirect()
    expect(handBackSkill(gate).tools.map((tool) => tool.name)).toEqual([HAND_BACK_TOOL])
  })

  it('hands back after reads and a dry run, and stops the run', async () => {
    const { gate, reports, runner } = await startDirect()
    ;(globalThis as any).window.slidesApi.applyTxn = vi.fn(async () => ({
      applied: false,
      dryRun: true,
      plan: ['[0] setFill s0/e_1'],
    }))
    const access = accessFor(gate)
    expect((await runCounted(gate, access, 'read_slide', { slideIndex: 0 })).isError).toBeFalsy()
    const dry = await runCounted(gate, access, 'apply_ops', {
      ops: [{ op: 'setFill' }],
      dry_run: true,
    })
    expect(dry.mutated).toBe(false)
    const out = await handBackSkill(gate).executeTool(
      { id: 'h', name: HAND_BACK_TOOL, input: { reason: 'needs the sales workbook' } },
      undefined,
    )
    expect(out.isError).toBeFalsy()
    expect(reports).toEqual([
      { requestId: 'r1', ok: false, changes: 0, handBack: true, error: 'needs the sales workbook' },
    ])
    expect(runner.cancels).toBe(1)
  })
})

describe('slides direct run: changes block the hand-back', () => {
  it('an applied batch counts', async () => {
    const { gate } = await startDirect()
    ;(globalThis as any).window.slidesApi.applyTxn = vi.fn(async () => ({
      applied: true,
      records: [{ op: 'setHidden', target: '0' }],
      slides: [slide],
    }))
    const exec = await runCounted(gate, accessFor(gate), 'apply_ops', {
      ops: [{ op: 'setHidden', target: { slide: 0 }, hidden: true }],
    })
    expect(exec.mutated).toBe(true)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('a batch whose commit threw midway still counts', async () => {
    const { gate } = await startDirect()
    ;(globalThis as any).window.slidesApi.applyTxn = vi.fn(async () => {
      throw new Error('main process went away mid-commit')
    })
    const exec = await runCounted(gate, accessFor(gate), 'apply_ops', {
      ops: [{ op: 'setHidden', target: { slide: 0 }, hidden: true }],
    })
    expect(exec.isError).toBe(true)
    expect(exec.mutated).toBeFalsy()
    expect(gate.handBack('x')).toBe('changed')
  })

  it('an edit script sent to the main process counts even when it threw', async () => {
    const { gate } = await startDirect()
    ;(globalThis as any).window.slidesApi.applyEditScript = vi.fn(async () => {
      throw new Error('ipc closed')
    })
    const deck = [
      {
        ...slide,
        nodes: [
          {
            id: 'e_1',
            sourceId: 'e_1',
            type: 'shape',
            box: {
              x: 100,
              y: 100,
              w: 400,
              h: 100,
              rotationDeg: 0,
              flipH: false,
              flipV: false,
              centerX: 300,
              centerY: 150,
            },
            fill: { kind: 'none' },
          },
        ],
      } as unknown as RenderSlide,
    ]
    const exec = await runCounted(
      gate,
      accessFor(gate, { getSlides: () => deck }),
      'execute_slide_script',
      {
        slideIndex: 0,
        code: "setBox('e_1', { x: 80, y: 60 });",
      },
    )
    expect(exec.isError).toBe(true)
    expect((globalThis as any).window.slidesApi.applyEditScript).toHaveBeenCalledTimes(1)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('a saved style template counts though the deck is unchanged', async () => {
    const { gate } = await startDirect()
    const saveStyleTemplate = vi.fn(async () => ({ ok: true }))
    const access = accessFor(gate, {
      saveStyleTemplate,
      loadSidecar: async () => ({ topic: 'Q3', styleSkill: 'navy and white', createdAt: '' }),
    } as Partial<DeckAccess>)
    const exec = await runCounted(gate, access, 'save_style_template', { name: 'Navy' })
    expect(exec.isError).toBeFalsy()
    // a confirmed write (the template file), though the deck is unchanged
    expect(exec.mutated).toBe(true)
    expect(exec.sideEffect).toBe(true)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('a call turned away before anything was sent leaves the hand-back open', async () => {
    const { gate } = await startDirect()
    const exec = await runCounted(gate, accessFor(gate), 'apply_ops', { ops: [] })
    expect(exec.isError).toBe(true)
    expect(gate.handBack('x')).toBe('accepted')
  })
})

/** a deck whose page `failPage` never generates, so its title stays "unfinished" */
function generatingAccess(gate: HostedRunGate | null, failPage: number, onPage?: () => void) {
  let pages = 0
  return accessFor(gate ?? createHostedRunGate(undefined), {
    getSlides: () => [] as RenderSlide[],
    landGeneratedPages: async () => {
      pages += 1
      return { ok: true, pages }
    },
    generatePageLocal: async (args: { pageIndex: number; title: string }) => {
      onPage?.()
      if (args.pageIndex === failPage) return { ok: false, error: 'mock fail' }
      return { ok: true, marker: `genpptx:PAGE${args.pageIndex}:${args.title}` }
    },
    generateStyleSkill: async () => ({ ok: true, styleSkill: 'STYLE' }),
  } as Partial<DeckAccess>)
}

const deckCall = (titles: string[]) =>
  ({
    id: 'deck',
    name: 'generate_deck',
    input: {
      core_hook: 'hook',
      style: 'navy',
      pages: titles.map((title, i) => ({ title, brief: `b${i}`, layout: 'data' })),
    },
  }) as never

describe('slides skill state belongs to one conversation', () => {
  it('a reset drops the planned deck and its unfinished titles', async () => {
    const skill = createSlidesSkill(generatingAccess(null, 2))
    await skill.executeTool(deckCall(['SECRET-ONE', 'SECRET-TWO']))
    expect(skill.buildContext?.()).toContain('SECRET-TWO')
    skill.resetConversation()
    expect(skill.buildContext?.()).not.toContain('SECRET-TWO')
    expect(skill.buildContext?.()).not.toContain('generation-progress')
  })

  it('a call in flight keeps writing to the state it started with', async () => {
    let skill: ReturnType<typeof createSlidesSkill> | null = null
    let resetOnce = true
    skill = createSlidesSkill(
      generatingAccess(null, 2, () => {
        // the conversation switches while the deck is being generated
        if (resetOnce) {
          resetOnce = false
          skill!.resetConversation()
        }
      }),
    )
    await skill.executeTool(deckCall(['OLD-ONE', 'OLD-TWO']))
    expect(skill.buildContext?.()).not.toContain('OLD-TWO')
  })
})

describe('slides commits: stop, hold and honest mutation', () => {
  it('a stop during page generation never sends the slide replacement', async () => {
    const { gate } = await startDirect()
    const stop = new AbortController()
    const regenerateSlide = vi.fn(async () => ({ ok: true }))
    const access = accessFor(gate, {
      regenerateSlide,
      generatePageLocal: async (args: { signal?: AbortSignal }) => {
        // the stop arrives while the page request is out, and reaches it
        stop.abort()
        expect(args.signal?.aborted).toBe(true)
        return { ok: true, marker: 'genpptx:PAGE1:x' }
      },
    } as Partial<DeckAccess>)
    const exec = await createSlidesSkill(access).executeTool!(
      { id: 'r', name: 'regenerate_slide', input: { slideIndex: 0, brief: 'tighter' } } as never,
      stop.signal,
    )
    expect(exec.isError).toBe(true)
    expect(exec.output).toContain('stopped before this change was sent')
    expect(regenerateSlide).not.toHaveBeenCalled()
    expect(gate.handBack('x')).toBe('accepted')
  })

  it('holds the run from the first commit sent until the call settles', async () => {
    const { gate } = await startDirect()
    const held: Promise<unknown>[] = []
    let commit: (value: unknown) => void = () => {}
    ;(globalThis as any).window.slidesApi.applyTxn = vi.fn(
      () => new Promise((resolve) => (commit = resolve)),
    )
    const access = accessFor(gate, { holdCommit: (p: Promise<unknown>) => held.push(p) })
    const settled = { done: false }
    const call = createSlidesSkill(access).executeTool!({
      id: 'a',
      name: 'apply_ops',
      input: { ops: [{ op: 'setHidden', target: { slide: 0 }, hidden: true }] },
    } as never)
    expect(held).toHaveLength(1)
    void held[0]!.then(() => (settled.done = true))
    await flush()
    expect(settled.done).toBe(false)
    commit({ applied: true, records: [], slides: [slide] })
    await call
    await flush()
    expect(settled.done).toBe(true)
  })

  it('a commit that landed and then failed still reports a mutation', async () => {
    const { gate } = await startDirect()
    ;(globalThis as any).window.slidesApi.applyTxn = vi.fn(async () => ({
      applied: true,
      records: [{ op: 'setHidden', target: '0' }],
      // no deck in the answer: applying it throws after the commit landed
    }))
    const exec = await createSlidesSkill(
      accessFor(gate, {
        applyDeck: (all: RenderSlide[]) => {
          if (!all) throw new Error('no deck in the answer')
        },
      } as Partial<DeckAccess>),
    ).executeTool!({
      id: 'a',
      name: 'apply_ops',
      input: { ops: [{ op: 'setHidden', target: { slide: 0 }, hidden: true }] },
    } as never)
    expect(exec.isError).toBe(true)
    expect(exec.mutated).toBe(true)
    gate.noteTool(exec)
    expect(gate.handBack('x')).toBe('changed')
  })

  it('a generated image is a side effect, and so is a generation that threw', async () => {
    const ok = await startDirect()
    ;(globalThis as any).window.slidesApi.generateImage = vi.fn(async () => ({
      url: 'file:///store/img.png',
    }))
    const made = await runCounted(ok.gate, accessFor(ok.gate), 'generate_image', {
      prompt: 'a fox',
    })
    expect(made.sideEffect).toBe(true)
    expect(ok.gate.handBack('x')).toBe('changed')

    const threw = await startDirect()
    ;(globalThis as any).window.slidesApi.generateImage = vi.fn(async () => {
      throw new Error('ipc closed')
    })
    const lost = await runCounted(threw.gate, accessFor(threw.gate), 'generate_image', {
      prompt: 'a fox',
    })
    expect(lost.isError).toBe(true)
    expect(threw.gate.handBack('x')).toBe('changed')

    const refused = await startDirect()
    ;(globalThis as any).window.slidesApi.generateImage = vi.fn(async () => ({ error: 'quota' }))
    await runCounted(refused.gate, accessFor(refused.gate), 'generate_image', { prompt: 'a fox' })
    expect(refused.gate.handBack('x')).toBe('accepted')
  })
})
