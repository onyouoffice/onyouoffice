import { existsSync, readFileSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join, normalize, sep } from 'node:path'
import { parseSkillFrontmatter } from '@genoffice/agent-core'
import type { TemplateEntry, TemplateKind } from '../shared/template'

/**
 * The document templates the app ships: `skills/templates/<id>/`.
 *
 * Each template is a skill folder, so the same files serve two readers:
 *
 * - Home's Templates gallery reads the frontmatter (`title`, `kind`, `file`,
 *   `lang`, `category`) and `thumbnail.png`, and "new from template" copies
 *   the bytes of `file` (e.g. `templates/cover-letter.docx`) into a new,
 *   untitled document. The bundled file is never opened in place.
 * - The AI panel attaches the SKILL.md body when the user picks "Use with AI":
 *   the model never sees the binary, so the body describes the template's
 *   structure and how to fill it.
 *
 * Ids carry a `template-` prefix so they can never collide with a recommended
 * skill (`business-report`, `meeting-minutes`, ...) in the user's skills folder.
 * The renderer only ever sends an id back; every path is built here.
 */

const KINDS: readonly TemplateKind[] = ['docx', 'xlsx', 'pptx']
const ID_RE = /^template-[a-z0-9][a-z0-9-]*$/
/** a thumbnail travels as a data URL over IPC; anything larger is a mistake, not a picture */
const MAX_THUMBNAIL_BYTES = 512 * 1024

/** one template folder, resolved: what the gallery shows plus where its files are */
export interface TemplateRecord extends Omit<TemplateEntry, 'thumbnail'> {
  dir: string
  /** absolute path of the document file the template starts */
  file: string
  skillPath: string
  /** the frontmatter's `prompt`: what "Use with AI" puts in the composer */
  prompt: string
}

export function isTemplateId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id)
}

/**
 * A `file:` value must stay inside its own folder and name a file of the
 * template's kind; `../` or an absolute path is refused, not resolved.
 */
function templateFile(dir: string, rel: string, kind: TemplateKind): string | null {
  if (!rel || rel.startsWith('/') || rel.includes('\\') || /^[A-Za-z]:/.test(rel)) return null
  if (rel.split('/').some((p) => p === '..' || p === '' || p === '.')) return null
  if (!rel.toLowerCase().endsWith(`.${kind}`)) return null
  const full = normalize(join(dir, rel))
  if (!full.startsWith(dir + sep)) return null
  return full
}

/** read one template folder; null when it is not a complete template */
export function readTemplate(rootDir: string, id: string): TemplateRecord | null {
  if (!isTemplateId(id)) return null
  const dir = join(rootDir, id)
  const skillPath = join(dir, 'SKILL.md')
  let text: string
  try {
    text = readFileSync(skillPath, 'utf8')
  } catch {
    return null
  }
  const fm = parseSkillFrontmatter(text)
  if (!fm || fm.name.trim() !== id) return null
  const kind = fm.extra.kind?.trim() as TemplateKind
  if (!KINDS.includes(kind)) return null
  const file = templateFile(dir, fm.extra.file?.trim() ?? '', kind)
  if (!file || !existsSync(file)) return null
  return {
    id,
    title: fm.extra.title?.trim() || id.replace(/^template-/, ''),
    description: fm.description,
    kind,
    lang: fm.extra.lang?.trim() || 'en',
    category: fm.extra.category?.trim() || 'other',
    dir,
    file,
    skillPath,
    prompt: fm.extra.prompt?.trim() ?? '',
  }
}

/** every complete template under `rootDir`, in folder-name order */
export async function listTemplateRecords(rootDir: string): Promise<TemplateRecord[]> {
  let names: string[]
  try {
    names = await readdir(rootDir)
  } catch {
    return []
  }
  const out: TemplateRecord[] = []
  for (const name of names.sort()) {
    const record = readTemplate(rootDir, name)
    if (record) out.push(record)
  }
  return out
}

type LocalizedText = { title?: string; description?: string; prompt?: string }

/** `locales/<lang>.json`: id -> { title, description, prompt } for the UI language */
function localizedTexts(rootDir: string, uiLang: string): Record<string, LocalizedText> {
  if (uiLang === 'en') return {}
  try {
    const raw = JSON.parse(readFileSync(join(rootDir, 'locales', `${uiLang}.json`), 'utf8'))
    return raw && typeof raw === 'object' ? (raw as Record<string, LocalizedText>) : {}
  } catch {
    return {}
  }
}

/** a record with its card texts in the UI language, when the locale file has them */
export function localizeTemplate(
  record: TemplateRecord,
  rootDir: string,
  uiLang: string,
): TemplateRecord {
  const own = localizedTexts(rootDir, uiLang)[record.id]
  if (!own) return record
  return {
    ...record,
    title: typeof own.title === 'string' && own.title ? own.title : record.title,
    description:
      typeof own.description === 'string' && own.description ? own.description : record.description,
    prompt: typeof own.prompt === 'string' && own.prompt ? own.prompt : record.prompt,
  }
}

async function thumbnailDataUrl(dir: string): Promise<string | undefined> {
  try {
    const bytes = await readFile(join(dir, 'thumbnail.png'))
    if (bytes.length === 0 || bytes.length > MAX_THUMBNAIL_BYTES) return undefined
    return `data:image/png;base64,${bytes.toString('base64')}`
  } catch {
    return undefined
  }
}

/**
 * The gallery: templates written in the UI language first, then English ones,
 * and nothing in a third language (a Korean resume is noise in a German UI).
 */
export async function listTemplates(rootDir: string, uiLang: string): Promise<TemplateEntry[]> {
  const records = (await listTemplateRecords(rootDir)).filter(
    (r) => r.lang === uiLang || r.lang === 'en',
  )
  records.sort((a, b) => Number(b.lang === uiLang) - Number(a.lang === uiLang))
  return Promise.all(
    records.map(async (r) => {
      const { id, title, description, kind, lang, category } = localizeTemplate(r, rootDir, uiLang)
      const thumbnail = await thumbnailDataUrl(r.dir)
      return { id, title, description, kind, lang, category, ...(thumbnail ? { thumbnail } : {}) }
    }),
  )
}

/** the SKILL.md body the AI panel attaches for a template, or null for an unknown id */
export function templateSkillBody(rootDir: string, id: unknown): string | null {
  if (!isTemplateId(id)) return null
  const record = readTemplate(rootDir, id)
  if (!record) return null
  return parseSkillFrontmatter(readFileSync(record.skillPath, 'utf8'))?.body ?? null
}

/** a file name for the new document: the card title, made safe for every file system */
export function templateFileName(title: string, kind: TemplateKind): string {
  const stem = [...title]
    .map((ch) => (ch.charCodeAt(0) < 0x20 || '/\\:*?"<>|'.includes(ch) ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 80)
  return `${stem || 'Template'}.${kind}`
}

/** how each kind becomes a new tab; each returns the tab id, or undefined when none opened */
export interface TemplateOpeners {
  docx(bytes: Buffer, name: string): string | undefined | Promise<string | undefined>
  xlsx(bytes: Buffer, name: string): string | undefined | Promise<string | undefined>
  pptx(bytes: Buffer, name: string): string | undefined | Promise<string | undefined>
}

/**
 * New from template: resolve the id, read the bundled bytes (never handing out
 * the path) and pass them, with the localized card title as the file name, to
 * the opener for the template's kind. Throws for an id the listing would not show.
 */
export async function openFromTemplate(
  rootDir: string,
  id: unknown,
  uiLang: string,
  openers: TemplateOpeners,
): Promise<{ record: TemplateRecord; tabId: string | undefined }> {
  if (!isTemplateId(id)) throw new Error('unknown template')
  const raw = readTemplate(rootDir, id)
  if (!raw) throw new Error('unknown template')
  const record = localizeTemplate(raw, rootDir, uiLang)
  const bytes = await readFile(record.file)
  const tabId = await openers[record.kind](bytes, templateFileName(record.title, record.kind))
  return { record, tabId }
}
