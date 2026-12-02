/**
 * project-store type definitions.
 * Mirrors the cloud project model, implemented on the local filesystem.
 */

// ────────────────────────────────────────────────────────────
// Tool types
// ────────────────────────────────────────────────────────────

export interface ToolActivity {
  name: string
  summary: string
  isError?: boolean
  /** Tool input (JSON-serialized; truncated by the store layer) */
  input?: string
  /** Tool output (truncated by the store layer) */
  output?: string
}

/** Attachment metadata recorded with a user message (reference only, no bytes; moving/deleting the file just breaks the link) */
export interface ChatAttachment {
  name: string
  /** Absolute local path (if any) */
  path?: string
  /** Lowercase extension, no dot */
  ext?: string
  sizeBytes?: number
}

// ────────────────────────────────────────────────────────────
// Message structures
// ────────────────────────────────────────────────────────────

/**
 * One JSONL line corresponds to one message.
 * ts: UTC ISO string
 * seq: monotonically increasing integer within a chat (maintained by the store; the renderer sorts by seq)
 * attachments: not implemented in P0, field reserved only
 */
export interface ChatMessage {
  seq: number
  ts: string
  role: 'user' | 'assistant'
  text: string
  /** File path associated with the message */
  fileRef?: string
  /** Tool activity (with truncated inputs/outputs) */
  tools?: ToolActivity[]
  /** Attachment metadata of a user message */
  attachments?: ChatAttachment[]
  /** Document selection a user message targeted */
  scope?: ChatScope
  /**
   * Caller-assigned id, for conversations that branch: an edited question is
   * a sibling of the original, both pointing at the same parent. Records
   * without one (older transcripts) read as one linear chain in seq order.
   */
  id?: string
  /** The id of the message this one follows; null starts the conversation */
  parentId?: string | null
}

/**
 * Per-conversation settings kept beside the transcript (`<chatId>.state.json`),
 * because the transcript itself is append-only.
 */
export interface ChatThreadState {
  /** a name the reader gave the conversation; absent means "label it by its first question" */
  title?: string
  /** the last message of the branch the reader was looking at */
  leafId?: string
  /** files the conversation opened or created, oldest first (absolute paths) */
  documents?: string[]
}

/** What a user message was scoped to: a caption plus an excerpt of the selected content */
export interface ChatScope {
  label: string
  text?: string
}

// ────────────────────────────────────────────────────────────
// Project & index structures
// ────────────────────────────────────────────────────────────

export interface ProjectInfo {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export interface ProjectData extends ProjectInfo {
  files: string[]
}

export interface ProjectIndex {
  projects: ProjectInfo[]
  /** absolute path → projectId */
  fileMap: Record<string, string>
  /**
   * Absolute path → stable chatId (registered on first resolve).
   * Once assigned, a chatId never changes with the path; renaming/moving a file
   * only updates the key here, so history follows the file.
   * Old data without this map falls back to sha256(path) derivation.
   */
  chatIdByPath?: Record<string, string>
  /**
   * Same keys as chatIdByPath: which file the chat was bound to, so a different
   * file later created at a remembered path (the old one deleted or moved away
   * outside the app) starts its own chat instead of inheriting the old one.
   * Holds up to two accepted identities; the app's own saves refresh it.
   * An entry without identities (older data) adopts the file found at next open.
   */
  chatFileIdentity?: Record<string, FileIdentity[]>
  /**
   * Same keys as chatIdByPath: the conversation that was bound to the path
   * before a different file turned up there. It is never deleted for that
   * reason; the editor's chat panel offers it to the reader instead.
   */
  previousChatIdByPath?: Record<string, string>
}

/**
 * What tells one file at a path from another created there later: its
 * creation time in nanoseconds, as a decimal string of the bigint stat value,
 * left out where the file system does not report one (0). The device number
 * and the inode are deliberately not kept: the device changes when a volume
 * or share is mounted again, and an inode can be reused or remapped.
 */
export interface FileIdentity {
  birth?: string
}

export interface ChatMeta {
  chatId: string
  /** Last modification time of the JSONL file (UTC ISO) */
  updatedAt: string
  /** Approximate line count (estimated from file bytes, not exact) */
  approxCount: number
  /** The first thing asked in the thread, read from the file's head */
  firstQuestion?: string
  /** The name the reader gave the thread (ChatThreadState.title) */
  title?: string
}

// ────────────────────────────────────────────────────────────
// Extended API types (P1)
// ────────────────────────────────────────────────────────────

/**
 * Summary info returned by listProjects() (with aggregated fields)
 */
export interface ProjectSummary extends ProjectInfo {
  /** Number of files currently belonging to this project */
  fileCount: number
  /** Last active time: max of project.json updatedAt and all chat mtimes */
  lastActiveAt: string
  /** Whether this is the default project (cannot be deleted/renamed) */
  isDefault: boolean
}

/**
 * Project timeline entry: aggregates messages from all chats in a project, sorted by ts descending
 */
export interface TimelineEntry {
  /** Absolute file path (the file this chat belongs to) */
  filePath: string
  /** File name (basename) */
  fileName: string
  /** chat id */
  chatId: string
  /** Message time (UTC ISO) */
  ts: string
  /** Message sender */
  role: 'user' | 'assistant'
  /** First line of the message text (up to 120 chars) */
  preview: string
  /** Message seq within the chat */
  seq: number
}
