import { describe, expect, it } from 'vitest'

import { HAND_BACK_TOOL, createHandBackSkill, type HandBackAnswer } from '../src/hand-back-skill'
import { AgentLoop } from '../src/loop'
import { composeSkills, type AgentSkill } from '../src/skill'
import type { AgentStreamCallbacks, AgentTransport } from '../src/types'

function make(answer: HandBackAnswer) {
  const state = { active: false, reasons: [] as string[] }
  const skill = createHandBackSkill({
    active: () => state.active,
    handBack: (reason) => {
      state.reasons.push(reason)
      return answer
    },
  })
  return { state, skill }
}

const call = (reason: unknown) => ({ id: 'c1', name: HAND_BACK_TOOL, input: { reason } })

describe('createHandBackSkill', () => {
  it('offers the tool only while a direct run is in flight', () => {
    const { state, skill } = make('accepted')
    const composed = composeSkills('doc', '', [skill])
    expect(skill.tools).toEqual([])
    expect(composed.tools).toEqual([])
    state.active = true
    expect(skill.tools.map((tool) => tool.name)).toEqual([HAND_BACK_TOOL])
    expect(composed.tools.map((tool) => tool.name)).toEqual([HAND_BACK_TOOL])
  })

  it('tells the model where the message came from, in a direct run only', () => {
    const { state, skill } = make('accepted')
    expect(skill.buildContext?.()).toBe('')
    state.active = true
    expect(skill.buildContext?.()).toContain(HAND_BACK_TOOL)
  })

  it('hands the request back with its reason', async () => {
    const { state, skill } = make('accepted')
    const result = await skill.executeTool(call('  needs the notes tab  '))
    expect(state.reasons).toEqual(['needs the notes tab'])
    expect(result.isError).toBeUndefined()
    expect(result.mutated).toBeUndefined()
  })

  it('tells the model to carry on when the document already changed', async () => {
    const { skill } = make('changed')
    const result = await skill.executeTool(call('needs another file'))
    expect(result.isError).toBe(true)
    expect(result.output).toContain('stays with you')
  })

  it('answers an error outside a direct run and for a missing reason', async () => {
    const { state, skill } = make('unavailable')
    const result = await skill.executeTool(call(undefined))
    expect(state.reasons).toEqual([''])
    expect(result.isError).toBe(true)
  })

  it('stops the run before a call that follows it in the same model turn', async () => {
    const executed: string[] = []
    let requests = 0
    const transport: AgentTransport = {
      stream(_request: unknown, cb: AgentStreamCallbacks) {
        requests++
        queueMicrotask(() => {
          cb.onToolCall({ id: 'c1', name: HAND_BACK_TOOL, input: { reason: 'needs the notes' } })
          cb.onToolCall({ id: 'c2', name: 'edit', input: {} })
          cb.onDone()
        })
        return { cancel: () => queueMicrotask(() => cb.onDone()) }
      },
    } as AgentTransport
    const editor: AgentSkill = {
      id: 'editor',
      systemPrompt: '',
      tools: [
        { name: 'edit', description: 'changes the document', inputSchema: { type: 'object' } },
      ],
      executeTool: () => {
        executed.push('edit')
        return { output: 'changed', summary: 'edit', mutated: true }
      },
    }
    let done: { cancelled: boolean } | null = null
    const loop: AgentLoop = new AgentLoop({
      transport,
      skill: composeSkills('doc', '', [
        editor,
        createHandBackSkill({
          active: () => true,
          // what the editor's gate does on an accepted hand-back: stop the run at once
          handBack: () => {
            executed.push('hand-back')
            loop.cancel()
            return 'accepted'
          },
        }),
      ]),
      events: { onDone: (result) => (done = result) },
    })
    loop.run('put the target from my notes in L8')
    for (let i = 0; i < 20 && !done; i++) await new Promise((resolve) => setTimeout(resolve, 0))
    expect(executed).toEqual(['hand-back'])
    expect(done).toMatchObject({ cancelled: true })
    expect(requests).toBe(1)
  })
})
