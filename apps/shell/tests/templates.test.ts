import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isTemplateId,
  listTemplateRecords,
  listTemplates,
  openFromTemplate,
  readTemplate,
  templateFileName,
  templateSkillBody,
  type TemplateOpeners,
} from '../src/main/templates'

const REPO_TEMPLATES = join(__dirname, '..', '..', '..', 'skills', 'templates')

function skillMd(fields: Record<string, string>, body = 'Fill the template.'): string {
  const lines = Object.entries(fields).map(([k, v]) => `${k}: ${v}`)
  return `---\n${lines.join('\n')}\n---\n\n${body}\n`
}

/** one template folder; `file` is written unless `withFile` is false */
function addTemplate(
  root: string,
  id: string,
  fields: Record<string, string> = {},
  { withFile = true, bytes = 'PK-bytes' }: { withFile?: boolean; bytes?: string } = {},
): void {
  const dir = join(root, id)
  mkdirSync(join(dir, 'templates'), { recursive: true })
  const all = {
    name: id,
    description: `${id} description`,
    kind: 'docx',
    file: 'templates/t.docx',
    title: `${id} title`,
    ...fields,
  }
  writeFileSync(join(dir, 'SKILL.md'), skillMd(all))
  if (withFile) writeFileSync(join(dir, all.file.replace(/\.\.\//g, '')), bytes)
}

function scratch(): string {
  return mkdtempSync(join(tmpdir(), 'onyou-templates-'))
}

/** openers that record what they were handed and return a fake tab id */
function recordingOpeners() {
  const calls: Array<{ kind: string; bytes: Buffer; name: string }> = []
  const opener =
    (kind: string) =>
    (bytes: Buffer, name: string): string => {
      calls.push({ kind, bytes, name })
      return `tab-${kind}`
    }
  const openers: TemplateOpeners = {
    docx: opener('docx'),
    xlsx: opener('xlsx'),
    pptx: opener('pptx'),
  }
  return { calls, openers }
}

describe('template discovery', () => {
  it('lists complete templates and skips folders that are not one', async () => {
    const root = scratch()
    addTemplate(root, 'template-ok')
    addTemplate(root, 'template-sheet', { kind: 'xlsx', file: 'templates/s.xlsx' })
    // no SKILL.md
    mkdirSync(join(root, 'template-empty'))
    // the frontmatter name must equal the folder
    addTemplate(root, 'template-renamed', { name: 'template-other' })
    // the file is missing
    addTemplate(root, 'template-nofile', {}, { withFile: false })
    // a kind the gallery cannot open
    addTemplate(root, 'template-pdf', { kind: 'pdf', file: 'templates/t.pdf' })
    // the file's extension does not match the kind
    addTemplate(root, 'template-mismatch', { kind: 'xlsx', file: 'templates/t.docx' })
    // no `template-` prefix: could collide with a recommended skill
    addTemplate(root, 'business-report')
    // bad frontmatter
    mkdirSync(join(root, 'template-broken'))
    writeFileSync(join(root, 'template-broken', 'SKILL.md'), 'no frontmatter here')
    mkdirSync(join(root, 'locales'))

    const ids = (await listTemplateRecords(root)).map((r) => r.id)
    expect(ids).toEqual(['template-ok', 'template-sheet'])
  })

  it('refuses a file path that leaves the template folder', () => {
    const root = scratch()
    addTemplate(
      root,
      'template-escape',
      { file: '../template-ok/templates/t.docx' },
      { withFile: false },
    )
    addTemplate(root, 'template-ok')
    addTemplate(root, 'template-absolute', { file: '/etc/hosts.docx' }, { withFile: false })
    expect(readTemplate(root, 'template-escape')).toBeNull()
    expect(readTemplate(root, 'template-absolute')).toBeNull()
    expect(readTemplate(root, '../template-ok')).toBeNull()
  })

  it('returns an empty gallery when the folder is missing', async () => {
    expect(await listTemplates(join(scratch(), 'nope'), 'en')).toEqual([])
  })

  it('shows UI-language templates first, English ones next, and hides other languages', async () => {
    const root = scratch()
    addTemplate(root, 'template-a-en', { lang: 'en' })
    addTemplate(root, 'template-b-ko', { lang: 'ko' })
    addTemplate(root, 'template-c-ja', { lang: 'ja' })
    expect((await listTemplates(root, 'ko')).map((t) => t.id)).toEqual([
      'template-b-ko',
      'template-a-en',
    ])
    expect((await listTemplates(root, 'de')).map((t) => t.id)).toEqual(['template-a-en'])
  })

  it('localizes card texts from locales/<lang>.json and keeps English otherwise', async () => {
    const root = scratch()
    addTemplate(root, 'template-letter', { title: 'Letter' })
    mkdirSync(join(root, 'locales'))
    writeFileSync(
      join(root, 'locales', 'ko.json'),
      JSON.stringify({ 'template-letter': { title: '편지', description: '설명' } }),
    )
    const [ko] = await listTemplates(root, 'ko')
    expect(ko).toMatchObject({ title: '편지', description: '설명', kind: 'docx' })
    const [en] = await listTemplates(root, 'en')
    expect(en).toMatchObject({ title: 'Letter', description: 'template-letter description' })
  })

  it('sends the thumbnail as a PNG data URL, and nothing when there is none', async () => {
    const root = scratch()
    addTemplate(root, 'template-pic')
    addTemplate(root, 'template-plain')
    writeFileSync(join(root, 'template-pic', 'thumbnail.png'), Buffer.from([0x89, 0x50]))
    const list = await listTemplates(root, 'en')
    expect(list[0]?.thumbnail).toBe('data:image/png;base64,iVA=')
    expect(list[1]).not.toHaveProperty('thumbnail')
  })

  it('discovers the shipped templates and each one has guidance for the AI', async () => {
    const records = await listTemplateRecords(REPO_TEMPLATES)
    expect(records.length).toBeGreaterThan(0)
    for (const r of records) {
      expect(isTemplateId(r.id)).toBe(true)
      expect(readFileSync(r.file).subarray(0, 2).toString()).toBe('PK')
      expect(templateSkillBody(REPO_TEMPLATES, r.id)?.length ?? 0).toBeGreaterThan(50)
    }
    const kinds = new Set(records.map((r) => r.kind))
    expect(kinds.has('docx') && kinds.has('xlsx')).toBe(true)
  })
})

describe('new from template', () => {
  it('hands the bundled bytes and the title as file name to the opener for the kind', async () => {
    const root = scratch()
    addTemplate(
      root,
      'template-budget',
      { kind: 'xlsx', file: 'templates/budget.xlsx', title: 'Budget: 2027 / plan' },
      { bytes: 'PK-workbook' },
    )
    const { calls, openers } = recordingOpeners()
    const { record, tabId } = await openFromTemplate(root, 'template-budget', 'en', openers)
    expect(tabId).toBe('tab-xlsx')
    expect(record.id).toBe('template-budget')
    expect(calls).toHaveLength(1)
    expect(calls[0]?.kind).toBe('xlsx')
    expect(calls[0]?.bytes.toString()).toBe('PK-workbook')
    expect(calls[0]?.name).toBe('Budget 2027 plan.xlsx')
    // a copy was handed out; the shipped file is untouched
    calls[0]!.bytes.write('XX')
    expect(readFileSync(join(root, 'template-budget', 'templates', 'budget.xlsx'), 'utf8')).toBe(
      'PK-workbook',
    )
  })

  it('names the new document in the UI language', async () => {
    const root = scratch()
    addTemplate(root, 'template-letter', { title: 'Letter' })
    mkdirSync(join(root, 'locales'))
    writeFileSync(
      join(root, 'locales', 'ko.json'),
      JSON.stringify({ 'template-letter': { title: '편지', prompt: '써 줘' } }),
    )
    const { calls, openers } = recordingOpeners()
    const { record } = await openFromTemplate(root, 'template-letter', 'ko', openers)
    expect(calls[0]?.name).toBe('편지.docx')
    expect(record.prompt).toBe('써 줘')
  })

  it('refuses ids the listing would not show, before any opener runs', async () => {
    const root = scratch()
    addTemplate(root, 'template-ok')
    const { calls, openers } = recordingOpeners()
    for (const bad of ['../template-ok', 'template-missing', 'business-report', 42, null]) {
      await expect(openFromTemplate(root, bad, 'en', openers)).rejects.toThrow('unknown template')
    }
    expect(calls).toHaveLength(0)
  })

  it('opens every shipped template through the opener of its kind', async () => {
    const { calls, openers } = recordingOpeners()
    for (const r of await listTemplateRecords(REPO_TEMPLATES)) {
      const { tabId } = await openFromTemplate(REPO_TEMPLATES, r.id, 'en', openers)
      expect(tabId).toBe(`tab-${r.kind}`)
    }
    expect(calls.every((c) => c.name.endsWith(`.${c.kind}`))).toBe(true)
  })
})

describe('template guidance and names', () => {
  it('returns the SKILL.md body without frontmatter, and null for unknown ids', () => {
    const root = scratch()
    addTemplate(root, 'template-ok')
    expect(templateSkillBody(root, 'template-ok')).toBe('Fill the template.\n')
    expect(templateSkillBody(root, 'template-nope')).toBeNull()
    expect(templateSkillBody(root, '../x')).toBeNull()
  })

  it('makes a safe file name from any title', () => {
    expect(templateFileName('Cover letter', 'docx')).toBe('Cover letter.docx')
    expect(templateFileName('a/b\\c:d*e?f"g<h>i|j', 'pptx')).toBe('a b c d e f g h i j.pptx')
    expect(templateFileName('...', 'xlsx')).toBe('Template.xlsx')
    expect(templateFileName('x'.repeat(200), 'docx')).toHaveLength(85)
  })
})
