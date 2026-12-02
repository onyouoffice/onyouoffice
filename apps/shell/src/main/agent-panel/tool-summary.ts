import { isAbsolute, relative } from 'node:path'
import type { AgentToolKind } from '../../shared/agent-panel-api'

/** Longest detail text sent to a card; the rest is cut with an ellipsis. */
export const DETAIL_LIMIT = 2_000

export function clip(text: string, limit = DETAIL_LIMIT): string {
  const value = text.trim()
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

/** The CLIs' own messages name their product; the panel says "claude CLI" instead. */
export function plainCliText(text: string): string {
  return text.replace(/Claude Code/gi, 'the claude CLI').trim()
}

/** A path inside the session folder is shown relative to it. */
export function displayPath(cwd: string, path: unknown): string {
  if (typeof path !== 'string' || !path) return ''
  if (!isAbsolute(path)) return path
  const rel = relative(cwd, path)
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : path
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export interface ToolSummary {
  title: string
  kind: AgentToolKind
  detail?: string
}

/** Card text for one of the claude CLI's built-in tools (or an MCP tool). */
export function claudeToolSummary(cwd: string, name: string, input: unknown): ToolSummary {
  const args = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const path = displayPath(cwd, args.file_path ?? args.notebook_path ?? args.path)
  switch (name) {
    case 'Read':
      return { title: `Read ${path}`, kind: 'read' }
    case 'Write':
      return { title: `Write ${path}`, kind: 'edit', detail: clip(str(args.content), 600) }
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit': {
      const before = str(args.old_string)
      const after = str(args.new_string ?? args.new_source)
      const detail = before || after ? clip(`- ${before}\n+ ${after}`, 800) : ''
      return { title: `Edit ${path}`, kind: 'edit', ...(detail ? { detail } : {}) }
    }
    case 'Bash':
    case 'PowerShell': {
      const description = str(args.description)
      return {
        title: description || 'Run a command',
        kind: 'execute',
        detail: clip(str(args.command), 800),
      }
    }
    case 'Glob':
    case 'Grep':
      return {
        title: `Search ${str(args.pattern)}`.trim(),
        kind: 'search',
        ...(path ? { detail: path } : {}),
      }
    case 'WebFetch':
      return { title: `Fetch ${str(args.url)}`.trim(), kind: 'fetch' }
    case 'WebSearch':
      return { title: `Search the web: ${str(args.query)}`, kind: 'fetch' }
    default: {
      const json = Object.keys(args).length ? clip(JSON.stringify(args, null, 2), 800) : ''
      return { title: name, kind: 'other', ...(json ? { detail: json } : {}) }
    }
  }
}

/** Text of a tool result block (a string or a list of text parts). */
export function toolResultText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
          ? (part as { text: string }).text
          : '',
      )
      .filter(Boolean)
      .join('\n')
  }
  return ''
}
