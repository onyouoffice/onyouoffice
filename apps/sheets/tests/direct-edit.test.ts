import { describe, expect, it, vi } from 'vitest'
import type { AgentTransport } from '@genoffice/agent-core'
import { parseDirectEdit, runDirectEdit, matchesEdit } from '../src/renderer/ai/direct-edit'
import { resolveStyleIntent } from '../src/renderer/ai/style-intent'
import type { SheetsSkillDeps } from '../src/renderer/ai/tools'

const mixed = 'A1에 매출, B1에 500을 입력하고 A1:B1을 굵게 해 줘.'
const instruction = 'A1에 매출, B1에 금액을 입력하고 A1:B1을 굵게 해 줘.'
const edit = parseDirectEdit(instruction)!
const reply = '{"writes":[["A1","매출"],["B1","금액"]],"style":["A1:B1","bold"]}'

describe('bounded spreadsheet edits', () => {
  it('pins addresses, types, and style before contacting the model', () => {
    expect(edit).toEqual({ ...JSON.parse(reply), addresses: ['A1', 'B1'], formatted: ['A1', 'B1'] })
    expect(parseDirectEdit('Set a1 to Sales, B1 to 500 and make A1:B1 bold.')?.writes).toEqual([
      ['A1', 'Sales'],
      ['B1', 500],
    ])
    expect(parseDirectEdit('A1에 10을 입력해 줘')?.writes).toEqual([['A1', 10]])
    expect(parseDirectEdit('B3:B4를 기울임꼴로 해주세요')?.style).toEqual(['B3:B4', 'italic'])
    expect(parseDirectEdit('Make D4 underlined')?.style).toEqual(['D4', 'underline'])
    expect(parseDirectEdit('Set XFD1048576 to 1.25')?.writes).toEqual([['XFD1048576', 1.25]])
  })
  it.each([
    'A1에 =B2를 입력해 줘',
    'A1에 B2를 입력해 줘',
    'A1에 1,000을 입력해 줘',
    'A1에 007을 입력해 줘',
    'A1:B1을 굵게 해제해 줘',
    'A1에 오늘 날짜를 입력해 줘',
    'Set A1 to 100%',
    'Set A1 to 12/3',
    'Set A1 to 1234567890123456',
    'Set Sheet2!A1 to total',
    'Set A1 to 1, a1 to 2',
    'Make A0 bold',
    'Make XFE1 bold',
    'Make A1048577 bold',
    'Make A1:B17 bold',
    'Make B1:A1 bold',
    'Set A1 to true',
    'Set A1 to 1 and clear B1',
    'Set A1 to 2\nSet B1 to 3',
    'Make A1:A1048576 bold',
    'Set A1 to 1, A2 to 2, A3 to 3, A4 to 4, A5 to 5, A6 to 6, A7 to 7, A8 to 8, A9 to 9',
  ])('leaves %s to the agent', (text) => expect(parseDirectEdit(text)).toBeNull())
  it('does not silently strip the end of a Korean word', () => {
    for (const word of ['가을', '마을', '노을']) {
      expect(parseDirectEdit('A1에 ' + word + ' 입력해줘')).toBeNull()
      expect(parseDirectEdit('A1에 ' + word + ' 입력하고 A1을 굵게 해 줘')).toBeNull()
      expect(parseDirectEdit('A1에 ' + word + '을 입력해줘')?.writes).toEqual([['A1', word]])
    }
    expect(parseDirectEdit('A1에 사과를 입력해줘')?.writes).toEqual([['A1', '사과']])
  })
  it('requires a complete independent match', () => {
    expect(matchesEdit(edit, reply)).toBe(true)
    expect(matchesEdit(edit, '```json\n' + reply + '\n```')).toBe(true)
    for (const body of [
      'null',
      '{}',
      reply.slice(0, -1),
      reply + ' Done',
      reply.replace('A1', 'A2'),
      reply.replace('bold', 'italic'),
      reply.replace('"금액"', '500'),
      reply.replace('금액', '항목'),
      reply.replace('{', '{"extra":1,'),
    ])
      expect(matchesEdit(edit, body)).toBe(false)
  })
})

function fixture(body = reply, stop = 'end_turn') {
  const controller = new AbortController()
  const stream = vi.fn<AgentTransport['stream']>((_, callbacks) => {
    callbacks.onDelta(body)
    callbacks.onStopReason?.(stop)
    callbacks.onDone()
    return { cancel: vi.fn() }
  })
  const proposeOperations = vi.fn().mockReturnValue({
    ok: true,
    plan: {
      cellChanges: [],
      structuralChanges: [],
      sheetRenames: [],
      formatChanges: [],
      warnings: [],
    },
    applied: Promise.resolve({ ok: true }),
  })
  const req = {
    instruction,
    edit,
    sheetId: 'sheet',
    occupied: ['A1'],
    transport: { stream },
    events: { onToolExecuted: vi.fn() },
    deps: { proposeOperations } as unknown as SheetsSkillDeps,
    signal: controller.signal,
    current: vi.fn(() => true),
    verified: vi.fn(() => true),
    failure: 'failed',
    changed: vi.fn(() => false),
    stale: 'stale',
    mismatch: 'mismatch',
    review: 'review',
    summary: 'Updated',
  }
  return { req, stream, proposeOperations, controller }
}

describe('single model request', () => {
  it('sends only occupancy metadata and commits one validated batch', async () => {
    const { req, stream, proposeOperations } = fixture()
    await runDirectEdit(req)
    expect(stream).toHaveBeenCalledTimes(1)
    const request = stream.mock.calls[0]![0]
    expect(request.tools).toEqual([])
    expect(request.messages).toEqual([
      {
        role: 'user',
        text: JSON.stringify({ instruction, targets: ['A1', 'B1'], occupied: ['A1'] }),
      },
    ])
    expect(proposeOperations).toHaveBeenCalledTimes(1)
    expect(proposeOperations.mock.calls[0]![0]).toEqual([
      { op: 'set_cell', sheetId: 'sheet', address: 'A1', value: '매출' },
      { op: 'set_cell', sheetId: 'sheet', address: 'B1', value: '금액' },
      { op: 'format_range', sheetId: 'sheet', range: 'A1:B1', format: { bold: true } },
    ])
    expect(req.verified).toHaveBeenCalledOnce()
  })
  it.each(['stale', 'invalid', 'max_tokens', 'stopped'])(
    'never replays or applies a %s response',
    async (why) => {
      const { req, stream, controller, proposeOperations } = fixture(
        why === 'invalid' ? '{}' : reply,
        why,
      )
      if (why === 'stale') req.current.mockReturnValue(false)
      const pending = runDirectEdit(req)
      if (why === 'stopped') {
        controller.abort()
        await expect(pending).resolves.toBeNull()
      } else await expect(pending).rejects.toThrow()
      expect(stream).toHaveBeenCalledOnce()
      expect(proposeOperations).not.toHaveBeenCalled()
    },
  )
  it('does not replay a batch after a failed read-back', async () => {
    const { req, stream, proposeOperations } = fixture()
    req.verified.mockReturnValue(false)
    await expect(runDirectEdit(req)).resolves.toMatchObject({ verified: false, text: 'review' })
    expect(req.events.onToolExecuted).toHaveBeenCalledOnce()
    expect(proposeOperations).toHaveBeenCalledOnce()
    expect(stream).toHaveBeenCalledOnce()
  })

  it.each([true, false])(
    'pairs execution events when apply throws after mutation = %s',
    async (changed) => {
      const { req, proposeOperations } = fixture()
      req.changed.mockReturnValue(changed)
      proposeOperations.mockImplementation(() => {
        throw new Error('unexpected')
      })
      if (changed)
        await expect(runDirectEdit(req)).resolves.toMatchObject({ verified: false, text: 'review' })
      else await expect(runDirectEdit(req)).rejects.toThrow('failed')
      expect(req.events.onToolExecuted).toHaveBeenCalledOnce()
      expect(req.verified).not.toHaveBeenCalled()
    },
  )
  it('keeps the tool record for a partial apply even after a stop', async () => {
    const { req, controller, proposeOperations } = fixture()
    proposeOperations.mockImplementation(() => {
      controller.abort()
      return { ok: true, plan: {}, applied: Promise.resolve({ ok: false, partiallyApplied: true }) }
    })
    await expect(runDirectEdit(req)).resolves.toMatchObject({ verified: false, text: 'review' })
    expect(req.events.onToolExecuted).toHaveBeenCalledOnce()
  })
})

describe('literal spreadsheet commands', () => {
  it('does not bypass confirmation for unrelated text and number writes', async () => {
    const { req, stream, proposeOperations } = fixture('{}')
    const instruction = 'Set A1 to Sales, C4 to 3'
    await expect(
      runDirectEdit({ ...req, instruction, edit: parseDirectEdit(instruction)! }),
    ).rejects.toThrow('mismatch')
    expect(stream).toHaveBeenCalledOnce()
    expect(proposeOperations).not.toHaveBeenCalled()
  })
  it('honors cancellation before starting a local batch', async () => {
    const { req, stream, proposeOperations, controller } = fixture()
    controller.abort()
    await expect(
      runDirectEdit({ ...req, instruction: mixed, edit: parseDirectEdit(mixed)! }),
    ).resolves.toBeNull()
    expect(stream).not.toHaveBeenCalled()
    expect(proposeOperations).not.toHaveBeenCalled()
  })

  it.each([
    mixed,
    'Set B2 to Sales, C2 to 120, B3 to Cost, C3 to 75',
    'Make A1 bold',
    'Set B2 to 300',
    'B2를 500으로 바꿔 줘',
    'B5에 =SUM(B2:B3)을 입력해 줘.',
    'D1:E3에 다음 표를 입력해 줘.\n항목 | 금액\n식비 | 300\n교통비 | 100',
  ])('executes %s without connecting to the provider', async (command) => {
    const { req, stream, proposeOperations } = fixture()
    await runDirectEdit({ ...req, edit: parseDirectEdit(command)!, instruction: command })
    expect(stream).not.toHaveBeenCalled()
    expect(proposeOperations).toHaveBeenCalledOnce()
  })
  it('pins SUM sources and table dimensions', () => {
    expect(parseDirectEdit('Set B4 to =SUM(B1:B3)')?.sum).toEqual({
      address: 'B4',
      formula: '=SUM(B1:B3)',
      sources: ['B1', 'B2', 'B3'],
    })
    expect(parseDirectEdit('Put this table in A1:B2:\nName\tAmount\nSales\t123')?.writes).toEqual([
      ['A1', 'Name'],
      ['B1', 'Amount'],
      ['A2', 'Sales'],
      ['B2', 123],
    ])
  })
  it.each([
    'Set B2 to =SUM(B1:B2)',
    'Set A2 to =SUM(C5:C1)',
    'Set A3 to =SUM(B1:B65)',
    'Set B4 to =SUM(Sheet1!B1:B2)',
    'Set A1 to =SUM(A2:A3)+1',
    'Put this table in A1:B2:\nName|Value\nTax|=A1',
    'Put this table in A1:B3:\nName|Value\nTax|3',
    'Put this table in A1:B2:\nName|Value\nTax|',
    'A1을 001로 바꿔줘',
  ])('declines %s', (command) => expect(parseDirectEdit(command)).toBeNull())
})

describe('single decision for natural language formatting', () => {
  const instruction = '매출 부분 좀 눈에 띄게 해줘'
  const grid = { lastRow: 3, lastColumn: 1, header: (column: number) => ['분류', '매출'][column] }
  const addresses = ['B2', 'B3', 'B4']
  function request(answer: string, text = instruction, stop = 'end_turn') {
    const f = fixture(answer, stop)
    const intent = resolveStyleIntent(text, grid)
    if (!intent || intent === 'ask') throw Error('Expected a single resolved target')
    return {
      ...f,
      req: {
        ...f.req,
        instruction: text,
        clarify: 'clarify',
        edit: {
          intent,
          addresses: intent.addresses,
          formatted: intent.addresses,
          writes: [],
          style: null,
        },
      },
    }
  }

  it('resolves only the data under one matching header before asking for a command', async () => {
    const { req, stream, proposeOperations } = request('BOLD')
    expect(req.edit.intent).toEqual({ range: 'B2:B4', column: 1, addresses })
    await runDirectEdit(req)
    expect(stream).toHaveBeenCalledOnce()
    expect(stream.mock.calls[0]![0]).toMatchObject({
      tools: [],
      messages: [{ role: 'user', text: JSON.stringify({ instruction, target: 'B2:B4' }) }],
    })
    expect(proposeOperations).toHaveBeenCalledOnce()
    expect(proposeOperations.mock.calls[0]![0]).toEqual([
      { op: 'format_range', sheetId: 'sheet', range: 'B2:B4', format: { bold: true } },
    ])
    expect(req.verified).toHaveBeenCalledWith('bold')
  })
  it('supports explicit ranges and English headers with one matching style', () => {
    expect(resolveStyleIntent('B2:B4를 좀 더 두드러지게 해줘', grid)).toEqual({
      range: 'B2:B4',
      addresses,
    })
    expect(
      resolveStyleIntent('Please italicize the values under Sales', {
        ...grid,
        header: (c) => ['Item', 'sales'][c],
      }),
    ).toMatchObject({ range: 'B2:B4', required: 'italic' })
    expect(resolveStyleIntent('매출 열에 밑줄을 그어 줘', grid)).toMatchObject({
      range: 'B2:B4',
      required: 'underline',
    })
  })
  it.each([
    '그 부분 좀 강조해 줘',
    '매출 열 강조하지 마',
    '비용 열 강조해 줘',
    'Never make B2 bold',
    'Make B2:B40 stand out',
    'Make B4:B2 stand out',
    'Make XFE1 stand out',
  ])('clarifies %s before inference', (text) => {
    expect(resolveStyleIntent(text, grid)).toBe('ask')
  })
  it('rejects duplicate or uncertain headers and never truncates an oversized column', () => {
    for (const overrides of [
      { header: () => '매출' },
      { header: (c: number) => (c ? '매출' : null) },
      { lastRow: 33 },
      { lastColumn: 64 },
    ]) {
      expect(resolveStyleIntent(instruction, { ...grid, ...overrides })).toBe('ask')
    }
    expect(
      resolveStyleIntent('가을 강조해 줘', { ...grid, header: (c) => ['가', '가을'][c] }),
    ).toBe('ask')
  })
  it.each([
    '매출을 작년하고 비교해 줘',
    'Change all data to zero',
    'Remove bold from B2',
    '매출 열 굵게 해제해 줘',
    '매출 열에서 상위 2개만 강조해 줘',
    '매출 최대 금액 강조해 줘',
    '매출을 강조하고 저장해 줘',
    'Make B2 bold and italic',
  ])('leaves %s to the agent', (text) => {
    expect(resolveStyleIntent(text, grid)).toBeNull()
  })
  it.each(['ASK', 'BOLD C2', '{"bold":true}', 'BOLD', 'AGENT do something else'])(
    'never applies an invalid or conflicting %s response',
    async (answer) => {
      const { req, proposeOperations } = request(answer, '매출 열에 밑줄을 그어 줘')
      await expect(runDirectEdit(req)).resolves.toEqual({ text: 'clarify' })
      expect(proposeOperations).not.toHaveBeenCalled()
    },
  )
  it('only hands back a current request before any operation', async () => {
    const { req, proposeOperations } = request('AGENT')
    await expect(runDirectEdit(req)).resolves.toEqual({ route: 'agent' })
    req.current.mockReturnValue(false)
    await expect(runDirectEdit(req)).rejects.toThrow('stale')
    expect(proposeOperations).not.toHaveBeenCalled()
  })
  it.each(['stale', 'max_tokens', 'stopped'])('does not apply a %s decision', async (why) => {
    const { req, proposeOperations, controller } = request('BOLD', instruction, why)
    if (why === 'stale') req.current.mockReturnValue(false)
    const pending = runDirectEdit(req)
    if (why === 'stopped') {
      controller.abort()
      await expect(pending).resolves.toBeNull()
    } else await expect(pending).rejects.toThrow()
    expect(proposeOperations).not.toHaveBeenCalled()
  })
})
