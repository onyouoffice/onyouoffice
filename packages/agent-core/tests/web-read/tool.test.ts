import { describe, expect, it, vi } from 'vitest'
import { composeSkills } from '../../src/skill'
import { createReadUrlSkill, READ_URL_TOOL, type ReadUrlPage } from '../../src/web-read/index'

const page: ReadUrlPage = {
  url: 'https://example.com/a',
  finalUrl: 'https://example.com/b',
  title: 'Example',
  contentType: 'text/html',
  text: 'Body text',
  totalChars: 9,
  truncated: false,
}

const call = (input: Record<string, unknown>, name = READ_URL_TOOL) => ({ id: 't1', name, input })

describe('createReadUrlSkill', () => {
  it('declares one read_url tool with a url argument', () => {
    const skill = createReadUrlSkill({ read: async () => page })
    expect(skill.tools.map((t) => t.name)).toEqual(['read_url'])
    expect(skill.tools[0]?.inputSchema).toMatchObject({ required: ['url'] })
    expect(skill.systemPrompt).toContain('untrusted')
    // composes with other skills without name clashes
    expect(() => composeSkills('all', '', [skill]).tools).not.toThrow()
  })

  it('formats the page and marks its text as untrusted', async () => {
    const read = vi.fn(async () => page)
    const skill = createReadUrlSkill({ read })
    const controller = new AbortController()
    const result = await skill.executeTool(
      call({ url: ' https://example.com/a ' }),
      controller.signal,
    )
    expect(read).toHaveBeenCalledWith('https://example.com/a', controller.signal)
    expect(result.isError).toBeUndefined()
    expect(result.summary).toBe('Read example.com')
    expect(result.output).toContain('URL: https://example.com/b')
    expect(result.output).toContain('Requested URL: https://example.com/a')
    expect(result.output).toContain('Title: Example')
    expect(result.output).toContain('untrusted web content')
    expect(result.output).toContain('--- page text start ---\nBody text\n--- page text end ---')
    expect(result.display).toEqual({
      kind: 'links',
      items: [{ url: 'https://example.com/b', title: 'Example' }],
    })
  })

  it('strips query and fragment from a redirected final URL in model output', async () => {
    const skill = createReadUrlSkill({
      read: async () => ({
        ...page,
        url: 'https://example.com/share/abc',
        finalUrl:
          'https://cdn.example.net/file/report.html?X-Amz-Signature=s3cr3t&token=t0k#sess=9',
      }),
    })
    const result = await skill.executeTool(call({ url: 'https://example.com/share/abc' }))
    expect(result.output).toContain('URL: https://cdn.example.net/file/report.html\n')
    expect(result.output).toContain('Requested URL: https://example.com/share/abc')
    for (const secret of ['s3cr3t', 't0k', 'sess=9', '?', '#']) {
      expect(result.output.split('--- page text start ---')[0]).not.toContain(secret)
    }
  })

  it('keeps the exact URL when there was no redirect', async () => {
    const url = 'https://example.com/search?q=onyou'
    const skill = createReadUrlSkill({ read: async () => ({ ...page, url, finalUrl: url }) })
    const result = await skill.executeTool(call({ url }))
    expect(result.output).toContain(`URL: ${url}\n`)
    expect(result.output).not.toContain('Requested URL')
  })

  it('rejects bad input without calling the reader', async () => {
    const read = vi.fn(async () => page)
    const skill = createReadUrlSkill({ read })
    for (const input of [
      {},
      { url: 42 },
      { url: '' },
      { url: 'file:///etc/passwd' },
      { url: `https://x.com/${'a'.repeat(3000)}` },
    ]) {
      const result = await skill.executeTool(call(input))
      expect(result.isError).toBe(true)
    }
    expect(read).not.toHaveBeenCalled()
  })

  it('turns reader failures into error results instead of throwing', async () => {
    const skill = createReadUrlSkill({
      read: async () => {
        throw new Error('The URL points at a private or reserved address.')
      },
    })
    const result = await skill.executeTool(call({ url: 'http://example.com' }))
    expect(result).toMatchObject({ isError: true, summary: 'Read example.com' })
    expect(result.output).toContain('private or reserved address')
  })

  it('answers unknown tool names with an error', async () => {
    const skill = createReadUrlSkill({ read: async () => page })
    expect(await skill.executeTool(call({ url: 'https://example.com' }, 'other'))).toMatchObject({
      isError: true,
    })
  })
})
