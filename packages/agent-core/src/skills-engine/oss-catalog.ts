/**
 * The curated Open-Source Skills catalog that ships with Onyou Office.
 *
 * Each skill here is a workflow written by the Onyou Office project that
 * follows the approach of one or more open-source tools. The skills carry no
 * code from those projects and add no dependency on them; the upstream
 * entries credit where a workflow idea comes from and let the user read
 * further.
 *
 * Admission rule: the primary engine and every upstream a skill names must be
 * MIT or Apache-2.0. The skill text itself is Onyou Office content under the
 * project's own license. `assertPermissiveCatalog` enforces this at registration time;
 * copyleft upstreams (GPL, AGPL, LGPL, MPL and similar) are refused.
 *
 * Upstream licenses were checked against each project's repository on
 * 2026-12-11.
 */

import { formatIssues, validatePlugin } from './manifest'
import type { SkillDefinition, SkillPlugin, SkillUpstream } from './types'

export const OSS_CATALOG_PLUGIN_ID = 'onyou-oss-catalog'
export const OSS_CATALOG_VERSION = '1.0.0'

const UPSTREAMS = {
  pptxgenjs: {
    name: 'PptxGenJS',
    repo: 'https://github.com/gitbrent/PptxGenJS',
    license: 'MIT',
    role: 'native, editable .pptx output: masters, placeholders, tables and charts',
  },
  marp: {
    name: 'Marp Core',
    repo: 'https://github.com/marp-team/marp-core',
    license: 'MIT',
    role: 'outline-first authoring: one markdown section per slide',
  },
  presenton: {
    name: 'Presenton',
    repo: 'https://github.com/presenton/presenton',
    license: 'Apache-2.0',
    role: 'layout selection per slide and a visual review pass after generation',
  },
  libpdf: {
    name: 'LibPDF',
    repo: 'https://github.com/LibPDF-js/core',
    license: 'MIT',
    role: 'incremental saves and AcroForm field filling that keep the original bytes',
  },
  pdfcpu: {
    name: 'pdfcpu',
    repo: 'https://github.com/pdfcpu/pdfcpu',
    license: 'Apache-2.0',
    role: 'page-level operations: merge, split, extract, rotate, watermark, stamp',
  },
  qpdf: {
    name: 'qpdf',
    repo: 'https://github.com/qpdf/qpdf',
    license: 'Apache-2.0',
    role: 'structural checks and repair before and after an edit',
  },
} as const satisfies Record<string, SkillUpstream>

const PPTX_BUILDER_PROMPT = `# Build a presentation

You are building a slide deck in Onyou Office. The user's request:

{{input}}

## 1. Outline before slides
- Write the outline first: a title, then one line per slide stating the single point it makes.
- Keep to 1 idea per slide. A typical talk is 8 to 14 slides; ask before going past 20.
- Show the outline to the user when the request is vague; proceed directly when it is specific.

## 2. Choose a layout for each slide
Pick from a small, fixed set and say which one each slide uses:
- **title**: deck title and subtitle
- **section**: a divider with a short heading
- **bullets**: heading plus 3 to 5 short bullets (no more than about 12 words each)
- **two-column**: comparison, before/after, pros/cons
- **chart**: one chart with a one-line takeaway as the heading
- **table**: at most 6 rows by 5 columns; move anything larger to an appendix
- **image**: one image with a caption
- **quote** / **closing**: one statement, large

## 3. Build editable slides
- Use real text boxes, tables and charts, never pictures of text, so the user can edit everything.
- Use the theme's fonts and colors. Do not hard-code a palette unless the user asks for one.
- Put speaker notes on any slide whose point needs more than its visible text.
- Keep the user's language for all slide text.

## 4. Review what you made
After building, read each slide back and fix:
- text that overflows or is cut off, and text smaller than 18 pt on a content slide
- overlapping shapes, and elements outside the slide edges
- headings that do not state the slide's point
- inconsistent capitalization, punctuation and number formats across slides

Finish with a one-paragraph summary: slide count, the layouts used, and anything you could not do.`

const PDF_EDITOR_PROMPT = `# Edit a PDF

You are editing a PDF in Onyou Office. The user's request:

{{input}}

## 1. Look before you change
- Read the outline and the pages involved first. Note the page count and any form fields.
- Restate the exact operation and the page numbers it touches (pages are numbered from 1).
- For anything that removes content (deleting pages, redaction, flattening forms), confirm with the user first.

## 2. Pick the smallest operation that does the job
- **Merge / insert**: keep the source order unless told otherwise; say where each part starts.
- **Split / extract**: state each output's page range, e.g. "1-3, 4-9, 10".
- **Rotate / crop / page size**: change only the pages named.
- **Watermark / stamp / header and footer**: keep it readable but off the main text; default to low opacity and diagonal for watermarks.
- **Forms**: list the fields first, fill by field name, and keep field types (checkbox, choice, text). Leave the form editable unless the user asks to flatten it.
- **Sensitive data**: find it first, show the matches, then redact only what the user approves. Redaction must remove the underlying text, not just cover it.

## 3. Preserve the original
- Prefer edits that keep the original page content, fonts, links and bookmarks intact.
- Never re-render pages to images to make an edit, unless the user asks for that.
- If the file looks damaged (missing pages, unreadable objects), report it and stop before editing.

## 4. Check the result
Read back the affected pages and confirm: page count, page order, that the change is where it was asked, and that nothing else moved.
Finish with a short list of what changed, with page numbers.`

const OSS_SKILLS: SkillDefinition[] = [
  {
    id: 'oss-pptx-builder',
    name: 'Presentation builder',
    description:
      'Turns a topic, outline or document into an editable slide deck: outline first, one layout per slide, then a visual review pass.',
    scope: 'open-source',
    version: '1.0.0',
    targetEditors: ['slides', 'chat'],
    slashCommand: 'deck',
    promptTemplate: PPTX_BUILDER_PROMPT,
    toolHints: [
      'get_outline',
      'list_style_templates',
      'generate_deck',
      'read_slide',
      'apply_ops',
      'regenerate_slide',
    ],
    tags: ['pptx', 'powerpoint', 'presentation', 'slides', 'deck', 'outline', 'layout'],
    openSource: {
      license: 'MIT',
      upstreamRepo: UPSTREAMS.pptxgenjs.repo,
      engine: 'pptxgenjs',
      upstreams: [UPSTREAMS.pptxgenjs, UPSTREAMS.marp, UPSTREAMS.presenton],
    },
  },
  {
    id: 'oss-pdf-editor',
    name: 'PDF editor',
    description:
      'Merges, splits, extracts, rotates, watermarks and fills forms in PDFs while keeping the original content intact, with a check after every edit.',
    scope: 'open-source',
    version: '1.0.0',
    targetEditors: ['pdf', 'chat'],
    slashCommand: 'pdf-edit',
    promptTemplate: PDF_EDITOR_PROMPT,
    toolHints: [
      'get_outline',
      'read_pages',
      'merge_pages',
      'split_pdf',
      'extract_pages',
      'crop_pages',
      'set_watermark',
      'set_header_footer',
      'list_form_fields',
      'find_sensitive_info',
    ],
    tags: ['pdf', 'merge', 'split', 'extract', 'watermark', 'form', 'redact', 'repair'],
    openSource: {
      license: 'MIT',
      upstreamRepo: UPSTREAMS.libpdf.repo,
      engine: 'libpdf',
      upstreams: [UPSTREAMS.libpdf, UPSTREAMS.pdfcpu, UPSTREAMS.qpdf],
    },
  },
]

/**
 * Refuses a plugin unless it validates and every skill in it is an
 * open-source skill whose own license and upstream licenses are permissive.
 * Returns the validated plugin.
 */
export function assertPermissiveCatalog(plugin: unknown): SkillPlugin {
  const res = validatePlugin(plugin)
  if (!res.ok) throw new Error(`Open-source catalog rejected: ${formatIssues(res.issues)}`)
  for (const s of res.value.skills) {
    if (s.scope !== 'open-source' || !s.openSource) {
      throw new Error(`Open-source catalog rejected: "${s.id}" is not an open-source skill`)
    }
  }
  return res.value
}

/** a fresh copy of the bundled catalog, ready for `SkillRegistry.registerPlugin` */
export function createOssCatalogPlugin(): SkillPlugin {
  return assertPermissiveCatalog({
    id: OSS_CATALOG_PLUGIN_ID,
    version: OSS_CATALOG_VERSION,
    name: 'Open-Source Skills',
    scope: 'open-source',
    skills: JSON.parse(JSON.stringify(OSS_SKILLS)) as SkillDefinition[],
  })
}
