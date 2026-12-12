import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allowedFiles, assertAllowed, resolveInput, resolveOutput } from '../src/fs'

function setup() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'genoffice-files-')))
  const work = join(dir, 'work')
  const src = join(dir, 'src')
  mkdirSync(work)
  mkdirSync(src)
  const granted = join(src, 'brief.docx')
  const sibling = join(src, 'salary.xlsx')
  writeFileSync(granted, 'granted')
  writeFileSync(sibling, 'confidential')
  const env = {
    GENOFFICE_ALLOWED_ROOTS: work,
    GENOFFICE_ALLOWED_FILES: granted,
  } as NodeJS.ProcessEnv
  return { dir, work, src, granted, sibling, env }
}

describe('GENOFFICE_ALLOWED_FILES', () => {
  it('reads an exact granted file but not its siblings or its folder', () => {
    const { work, src, granted, sibling, env } = setup()
    expect(assertAllowed(granted, env, 'read')).toBe(granted)
    expect(resolveInput(granted, { cwd: work, env })).toBe(granted)
    expect(() => assertAllowed(sibling, env, 'read')).toThrow(/outside GENOFFICE_ALLOWED_ROOTS/)
    expect(() => resolveInput(sibling, { cwd: work, env })).toThrow()
    expect(() => assertAllowed(src, env, 'read')).toThrow()
    expect(() => assertAllowed(join(src, 'brief.docx', 'x'), env, 'read')).toThrow()
  })

  it('never grants a write, in place or beside the file', () => {
    const { work, src, granted, env } = setup()
    expect(() => assertAllowed(granted, env, 'write')).toThrow(/refusing to write/)
    expect(() => resolveOutput(granted, { cwd: work, env })).toThrow(/refusing to write/)
    expect(() => resolveOutput(join(src, 'out.docx'), { cwd: work, env })).toThrow()
    expect(resolveOutput('out.docx', { cwd: work, env })).toBe(join(work, 'out.docx'))
  })

  it('matches after resolving symlinks, both ways', () => {
    const { dir, work, granted, sibling, env } = setup()
    const toGranted = join(work, '..', 'alias.docx')
    symlinkSync(granted, toGranted)
    expect(assertAllowed(toGranted, env, 'read')).toBe(toGranted)
    const toSibling = join(dir, 'alias-sibling.xlsx')
    symlinkSync(sibling, toSibling)
    expect(() => assertAllowed(toSibling, env, 'read')).toThrow()
  })

  it('parses a PATH-style list, ignoring blanks and relative entries', () => {
    const { granted, sibling } = setup()
    expect(
      allowedFiles({
        GENOFFICE_ALLOWED_FILES: `${granted}${delimiter}${delimiter}rel.docx${delimiter}${sibling}`,
      }),
    ).toEqual([granted, sibling])
    expect(allowedFiles({})).toEqual([])
    expect(allowedFiles({ GENOFFICE_ALLOWED_FILES: '  ' })).toEqual([])
  })

  it('has no effect while the roots are unset (unrestricted)', () => {
    const { sibling, granted } = setup()
    expect(assertAllowed(sibling, { GENOFFICE_ALLOWED_FILES: granted }, 'write')).toBe(sibling)
  })
})

describe('GENOFFICE_ALLOWED_FILES spelling', () => {
  it('matches a granted file named in another Unicode normalization', () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'genoffice-nfd-')))
    const work = join(dir, 'work')
    mkdirSync(work)
    const nfd = join(dir, '보고서.docx'.normalize('NFD'))
    writeFileSync(nfd, 'granted')
    writeFileSync(join(dir, '급여.xlsx'), 'confidential')
    const env = { GENOFFICE_ALLOWED_ROOTS: work, GENOFFICE_ALLOWED_FILES: nfd } as NodeJS.ProcessEnv
    const nfc = join(dir, '보고서.docx'.normalize('NFC'))
    // the volume may or may not fold the two spellings; when it does, both read
    let sameFile = false
    try {
      sameFile = realpathSync.native(nfc) === realpathSync.native(nfd)
    } catch {
      // the NFC spelling does not exist on a volume that keeps names as written
    }
    expect(assertAllowed(nfd, env, 'read')).toBe(nfd)
    if (sameFile) expect(assertAllowed(nfc, env, 'read')).toBe(nfc)
    expect(() => assertAllowed(join(dir, '급여.xlsx'), env, 'read')).toThrow()
  })
})
