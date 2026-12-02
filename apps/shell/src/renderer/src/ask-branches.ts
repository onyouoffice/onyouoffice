/**
 * The Ask chat's conversation tree. Editing a sent question does not rewrite
 * history: the edited question is a sibling of the original (same parent),
 * and the answer that follows hangs under it. What the reader sees is one
 * path from the first message to a leaf; the version switcher under a
 * question moves the leaf to the newest message under a sibling.
 *
 * The transcript on disk is append-only, so the tree is a list in append
 * order where each message names its parent. Two rules fall out of that:
 * - the message appended last is always a leaf (its children would have been
 *   appended after it), so "newest leaf under X" is "last appended message
 *   that has X as an ancestor";
 * - with no stored leaf, the conversation opens on the last message appended,
 *   which is the branch the reader last sent from.
 *
 * Older transcripts carry no ids: their records read as one linear chain in
 * seq order. A parent that is not in the list (the store reads a bounded
 * tail) makes its child a root rather than an orphan nobody can reach.
 */

export interface BranchNode {
  id: string
  /** null starts the conversation */
  parentId: string | null
  role: 'user' | 'assistant'
}

/** the id a record without one gets: stable as long as its seq is */
export function legacyMessageId(seq: number): string {
  return `s${seq}`
}

let idSeq = 0
/** a fresh message id within the store's allowlist ([A-Za-z0-9_-], ≤ 64) */
export function newMessageId(now: number = Date.now()): string {
  idSeq = (idSeq + 1) % 1_000_000
  const rand = Math.floor(Math.random() * 36 ** 4).toString(36)
  return `m${now.toString(36)}${idSeq.toString(36)}${rand}`
}

export interface StoredTurn {
  seq: number
  role: string
  text: string
  id?: string
  parentId?: string | null
}

/**
 * Stored records as tree links, in append (seq) order. A record without an id
 * gets one from its seq; one without a parent link follows the record before
 * it, which is exactly what a linear transcript meant.
 */
export function linkStoredTurns<T extends StoredTurn>(
  stored: readonly T[],
): Array<T & { id: string; parentId: string | null }> {
  const sorted = [...stored].sort((a, b) => a.seq - b.seq)
  const out: Array<T & { id: string; parentId: string | null }> = []
  const seen = new Set<string>()
  for (const record of sorted) {
    let id = record.id ?? legacyMessageId(record.seq)
    // a duplicate id (a hand-edited file, a merge) would make two nodes one
    if (seen.has(id)) id = `${id}-${record.seq}`
    const previous = out[out.length - 1]
    let parentId: string | null =
      record.parentId === undefined ? (previous?.id ?? null) : record.parentId
    if (parentId !== null && !seen.has(parentId)) parentId = null
    seen.add(id)
    out.push({ ...record, id, parentId })
  }
  return out
}

/** the message appended last, which is the conversation's default leaf */
export function defaultLeaf(nodes: readonly BranchNode[]): string | null {
  return nodes[nodes.length - 1]?.id ?? null
}

/**
 * The path from the first message to `leafId`, oldest first. An unknown leaf
 * falls back to the default one, so a stale stored choice never empties the
 * conversation.
 */
export function visiblePath<T extends BranchNode>(nodes: readonly T[], leafId: string | null): T[] {
  if (nodes.length === 0) return []
  const byId = new Map(nodes.map((node) => [node.id, node]))
  let id: string | null = leafId !== null && byId.has(leafId) ? leafId : defaultLeaf(nodes)
  const path: T[] = []
  const visited = new Set<string>()
  while (id !== null && !visited.has(id)) {
    const node = byId.get(id)
    if (!node) break
    visited.add(id)
    path.push(node)
    id = node.parentId
  }
  return path.reverse()
}

/** whether `ancestorId` is `node` or one of its ancestors */
function descendsFrom(
  byId: ReadonlyMap<string, BranchNode>,
  node: BranchNode,
  ancestorId: string,
): boolean {
  let current: BranchNode | undefined = node
  const visited = new Set<string>()
  while (current && !visited.has(current.id)) {
    if (current.id === ancestorId) return true
    visited.add(current.id)
    current = current.parentId === null ? undefined : byId.get(current.parentId)
  }
  return false
}

/** the newest message under `id` (or `id` itself), which is always a leaf */
export function newestLeafUnder(nodes: readonly BranchNode[], id: string): string {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]!
    if (descendsFrom(byId, node, id)) return node.id
  }
  return id
}

export interface MessageVersions {
  /** the sibling ids, oldest first */
  ids: string[]
  /** this message's place among them */
  index: number
}

/**
 * The versions of one message: its siblings of the same role under the same
 * parent. A message with no edits has one version and no switcher.
 */
export function messageVersions(nodes: readonly BranchNode[], id: string): MessageVersions {
  const node = nodes.find((candidate) => candidate.id === id)
  if (!node) return { ids: [id], index: 0 }
  const ids = nodes
    .filter((other) => other.parentId === node.parentId && other.role === node.role)
    .map((other) => other.id)
  return { ids, index: Math.max(0, ids.indexOf(id)) }
}

/** the leaf to show after picking sibling `id` in a version switcher */
export function leafForVersion(nodes: readonly BranchNode[], id: string): string {
  return newestLeafUnder(nodes, id)
}
