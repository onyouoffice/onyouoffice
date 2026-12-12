import { describe, expect, it } from 'vitest'
import { groupProviders } from '../src/renderer/src/ai-provider-groups'

const ids = (list: { id: string }[]) => list.map((c) => c.id)

describe('Settings › AI Model provider groups', () => {
  it('puts the plans first, the free routes next and keyed providers last', () => {
    const catalog = [
      'onyou',
      'codex',
      'anthropic',
      'antigravity',
      'openai',
      'openrouter',
      'requesty',
      'custom',
    ].map((id) => ({ id }))
    const groups = groupProviders(catalog)
    expect(ids(groups.plan)).toEqual(['codex', 'antigravity', 'onyou'])
    expect(groups.free.local).toBe(true)
    expect(groups.free.openrouter?.id).toBe('openrouter')
    // the rest keep their catalog order; Custom stays for self-hosted endpoints
    expect(ids(groups.key)).toEqual(['anthropic', 'openai', 'requesty', 'custom'])
  })

  it('offers no local entry without the custom provider', () => {
    const groups = groupProviders([{ id: 'codex' }, { id: 'anthropic' }])
    expect(groups.free).toEqual({ local: false, openrouter: undefined })
    expect(ids(groups.key)).toEqual(['anthropic'])
  })
})
