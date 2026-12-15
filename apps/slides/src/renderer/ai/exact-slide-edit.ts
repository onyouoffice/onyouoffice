import { parseExactTextEdit, type AgentToolCall } from '@genoffice/agent-core'
import type { RenderSlide } from '@genoffice/pptx-render'
import type { ApplyTxnOp } from '../../shared/ipc'
import { redactLabelsOf, textForModel } from './redact-view'

// A durable element id is required. Only whole, single-run labels are safe
// to rewrite from the render tree. Leave partial matches and groups to AI.
export function exactSlideCall(
  text: string,
  slides: RenderSlide[],
  current: number,
): (AgentToolCall & Pick<ApplyTxnOp, 'expectedLabel'>) | null {
  const input = text.trim()
  const prefix =
    /^(?:on (?:slide ([1-9]\d{0,3})|this slide),? |(?:([1-9]\d{0,3})번|현재|이) *슬라이드에서 +)/i.exec(
      input,
    )
  if (!prefix) return null
  const page = prefix[1] ?? prefix[2]
  const index = page ? Number(page) - 1 : current
  const slide = slides[index]
  const edit = parseExactTextEdit(input.slice(prefix[0].length))
  if (
    !edit ||
    !slide?.partPath ||
    redactLabelsOf(slide).length ||
    slide.nodes.some((n) => n.type === 'group')
  )
    return null
  const matches = slide.nodes.filter((n) => textForModel(n).includes(edit.find))
  const el = matches[0]
  if (
    matches.length !== 1 ||
    !el ||
    el.locked ||
    el.decoration ||
    !el.sourceId ||
    (el.type !== 'shape' && el.type !== 'text')
  )
    return null
  const lines = el.text?.lines
  const run = lines?.[0]?.runs[0]
  if (
    !run ||
    lines?.length !== 1 ||
    lines[0]!.runs.length !== 1 ||
    run.text !== edit.find ||
    run.cap ||
    (run.srcText !== undefined && run.srcText !== run.text) ||
    lines[0]!.trailingSpace ||
    lines[0]!.trailingText ||
    lines[0]!.softBreakAfter !== undefined ||
    run.field ||
    run.fieldId ||
    run.equation ||
    run.image ||
    run.numType ||
    run.redact ||
    run.link
  )
    return null
  const target = { slide: index, el: el.sourceId }
  const op =
    'replace' in edit
      ? { op: 'setText', target, paragraphs: [{ runs: [{ text: edit.replace }] }] }
      : { op: 'setFont', target, font: { [edit.style]: true } }
  return {
    id: crypto.randomUUID(),
    name: 'apply_ops',
    input: { ops: [op] },
    expectedLabel: { ...target, partPath: slide.partPath, text: edit.find },
  }
}
