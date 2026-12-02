import { describe, expect, it } from 'vitest'

import type { OpenDocumentTab } from '../src/shared/tabs-api'
import {
  createDocumentRename,
  isInsideDir,
  renameFileName,
  RENAME_STEM_MAX_CHARS,
  type DocumentRenameDeps,
} from '../src/main/document-work'

describe('the name a rename asks for', () => {
  it('keeps the extension, added or already there', () => {
    expect(renameFileName('Q3 report', '.docx')).toEqual({ ok: true, name: 'Q3 report.docx' })
    expect(renameFileName('Q3 report.DOCX', '.docx')).toEqual({ ok: true, name: 'Q3 report.docx' })
    expect(renameFileName('  v1.2  notes ', '.md')).toEqual({ ok: true, name: 'v1.2 notes.md' })
  })

  it('refuses folders, another document type and unusable names', () => {
    expect(renameFileName('drafts/plan', '.docx').ok).toBe(false)
    expect(renameFileName('..\\plan', '.docx').ok).toBe(false)
    const other = renameFileName('plan.xlsx', '.docx')
    expect(other.ok === false && other.error).toContain('without .xlsx')
    expect(renameFileName('a:b', '.docx').ok).toBe(false)
    expect(renameFileName('CON', '.docx').ok).toBe(false)
    expect(renameFileName('   ', '.docx').ok).toBe(false)
    expect(renameFileName('...', '.docx').ok).toBe(false)
    expect(renameFileName(42, '.docx').ok).toBe(false)
    expect(renameFileName('x'.repeat(RENAME_STEM_MAX_CHARS + 1), '.docx').ok).toBe(false)
  })

  it('drops trailing dots, which Windows would strip on its own', () => {
    expect(renameFileName('Plan.', '.docx')).toEqual({ ok: true, name: 'Plan.docx' })
  })
})

describe('isInsideDir', () => {
  it('is true only below the folder', () => {
    expect(isInsideDir('/tmp/a/b.xlsx', '/tmp')).toBe(true)
    expect(isInsideDir('/tmp', '/tmp')).toBe(false)
    expect(isInsideDir('/tmpx/b.xlsx', '/tmp')).toBe(false)
  })
})

function host(tabs: OpenDocumentTab[], over: Partial<DocumentRenameDeps> = {}) {
  const calls: string[] = []
  const deps: DocumentRenameDeps = {
    openDocuments: async () => tabs,
    isScratchPath: (p) => p.startsWith('/tmp/'),
    defaultSaveDir: () => '/home/docs',
    uniquePathIn: (dir, name) => `${dir}/${name}`,
    renameFile: (path, name) => {
      calls.push(`rename ${path} ${name}`)
      return { ok: true, path: `${path.slice(0, path.lastIndexOf('/'))}/${name}` }
    },
    saveAs: async (tab, filePath) => {
      calls.push(`save ${tab.id} ${filePath}`)
      tab.filePath = filePath
    },
    ...over,
  }
  return { rename: createDocumentRename(deps), calls }
}

const tab = (over: Partial<OpenDocumentTab>): OpenDocumentTab => ({
  id: 't1',
  kind: 'docs',
  title: 'Report',
  active: true,
  dirty: false,
  ...over,
})

describe('renaming an open document', () => {
  it('renames a saved file where it is', async () => {
    const { rename, calls } = host([tab({ filePath: '/home/docs/Report.docx' })])
    await expect(rename({ id: 't1', name: 'Q3' })).resolves.toEqual({
      id: 't1',
      ok: true,
      name: 'Q3.docx',
      path: '/home/docs/Q3.docx',
    })
    expect(calls).toEqual(['rename /home/docs/Report.docx Q3.docx'])
  })

  it('keeps the extension the file actually has', async () => {
    const { rename, calls } = host([tab({ kind: 'sheets', filePath: '/home/docs/data.csv' })])
    await rename({ id: 't1', name: 'Sales' })
    expect(calls).toEqual(['rename /home/docs/data.csv Sales.csv'])
  })

  it('first-saves a never-saved document under the name in the default folder', async () => {
    const { rename, calls } = host([tab({})])
    await expect(rename({ id: 't1', name: 'Plan' })).resolves.toMatchObject({
      ok: true,
      saved: true,
      name: 'Plan.docx',
      path: '/home/docs/Plan.docx',
      adopted: true,
    })
    expect(calls).toEqual(['save t1 /home/docs/Plan.docx'])
  })

  it('treats a scratch copy (new workbook, imported file) as never saved', async () => {
    const { rename, calls } = host([
      tab({ kind: 'sheets', filePath: '/tmp/genoffice-imports/x/Book.xlsx' }),
    ])
    await rename({ id: 't1', name: 'Budget' })
    expect(calls).toEqual(['save t1 /home/docs/Budget.xlsx'])
  })

  it('says when the save left the tab on its draft', async () => {
    const { rename } = host([tab({})], { saveAs: async () => undefined })
    await expect(rename({ id: 't1', name: 'Plan' })).resolves.toMatchObject({
      ok: true,
      adopted: false,
    })
  })

  it('reports a refused rename, a failed save and an unknown tab', async () => {
    const refused = host([tab({ filePath: '/home/docs/Report.docx' })], {
      renameFile: () => ({ ok: false, error: 'exists' }),
    })
    await expect(refused.rename({ id: 't1', name: 'Q3' })).resolves.toEqual({
      id: 't1',
      ok: false,
      error: 'exists',
    })
    const failing = host([tab({})], {
      saveAs: async () => {
        throw new Error('disk full')
      },
    })
    await expect(failing.rename({ id: 't1', name: 'Q3' })).resolves.toMatchObject({
      ok: false,
      error: 'disk full',
    })
    await expect(host([]).rename({ id: 'nope', name: 'Q3' })).resolves.toMatchObject({
      ok: false,
    })
  })

  it('does not touch the disk for a name it refuses', async () => {
    const { rename, calls } = host([tab({ filePath: '/home/docs/Report.docx' })])
    await expect(rename({ id: 't1', name: '../x' })).resolves.toMatchObject({ ok: false })
    expect(calls).toEqual([])
  })

  it('refuses a PDF with no file of its own', async () => {
    const { rename } = host([tab({ kind: 'pdf' })])
    await expect(rename({ id: 't1', name: 'x' })).resolves.toMatchObject({ ok: false })
  })
})
