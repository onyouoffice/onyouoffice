import {
  parseOpenDocumentsInput,
  type OpenDocumentItem,
  type OpenDocumentsResult,
} from '@genoffice/agent-core'
import { INITIAL_PROMPT_MAX_CHARS } from '../shared/initial-prompt-api'
import { renameFileName } from './document-work'

/**
 * Home chat → editors: open each requested document as a new tab, hand its AI
 * panel the brief (the same take-once hand-off the Home composer used), and
 * put two of them side by side, or one beside the document on screen. Pure
 * over its deps so the order of the steps is testable without windows.
 */

export interface OpenDocumentsDeps {
  /**
   * open a new tab of this kind and queue `prompt` for its AI; the tab id, or
   * undefined. `stem`: the file name (no extension) the chat asked for, when
   * it makes a valid one; the new document starts under that name.
   */
  openWithPrompt(
    kind: OpenDocumentItem['kind'],
    prompt: string,
    stem?: string,
  ): Promise<string | undefined>
  /** show `leftId` and `rightId` side by side; false when the split could not be made */
  splitPair(leftId: string, rightId: string): boolean
  /**
   * the document tab on screen that a new document can open beside (the
   * focused half when a split is showing); undefined on Home or when it
   * cannot take half of a split
   */
  besideAnchorId(): string | undefined
}

/** what the editor's AI receives: the title first, then the brief, within the hand-off cap */
export function briefPrompt(item: OpenDocumentItem): string {
  const prompt = `${item.title}\n\n${item.brief}`
  // A validated brief already fits. Drop the redundant title before losing any instructions.
  return prompt.length <= INITIAL_PROMPT_MAX_CHARS ? prompt : item.brief
}

/** the requested title as a file name without its extension; undefined when it cannot be one */
export function titleStem(title: string, kind: OpenDocumentItem['kind']): string | undefined {
  const ext = `.${kind}`
  const named = renameFileName(title, ext)
  return named.ok ? named.name.slice(0, -ext.length) : undefined
}

export async function openDocuments(
  raw: unknown,
  deps: OpenDocumentsDeps,
): Promise<OpenDocumentsResult> {
  const parsed = parseOpenDocumentsInput(
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {},
  )
  if (!parsed.ok) throw new Error(parsed.error)
  const { documents, split, beside } = parsed.request
  // read before opening: the new tab takes the focus
  const anchor = beside ? deps.besideAnchorId() : undefined
  const tabIds: string[] = []
  // one at a time: each new tab takes the focus, so the last one opened is in front
  const failedIndices: number[] = []
  for (const [index, item] of documents.entries()) {
    try {
      const tabId = await deps.openWithPrompt(
        item.kind,
        briefPrompt(item),
        titleStem(item.title, item.kind),
      )
      if (tabId) {
        tabIds.push(tabId)
        continue
      }
    } catch (error) {
      console.warn('[home] open document failed:', error)
    }
    failedIndices.push(index)
  }
  const sideBySide =
    split && tabIds.length >= 2
      ? deps.splitPair(tabIds[0]!, tabIds[1]!)
      : anchor && tabIds.length === 1 && anchor !== tabIds[0]
        ? deps.splitPair(anchor, tabIds[0]!)
        : false
  return {
    opened: tabIds.length,
    split: sideBySide,
    ...(tabIds.length && failedIndices.length ? { failedIndices } : {}),
  }
}
