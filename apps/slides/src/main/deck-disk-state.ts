import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { relative } from 'node:path'

export function deckDigest(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

export async function deckFileDigest(path: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

export async function checkDeckTarget(
  session: { path: string; diskDigest?: string },
  target: string,
): Promise<void> {
  if (!session.diskDigest || !session.path || relative(session.path, target) !== '') return
  const digest = await deckFileDigest(target).catch(() => undefined)
  if (digest !== session.diskDigest)
    throw new Error(
      'The presentation changed on disk or is unavailable. Use Save As to keep your edits in a separate file.',
    )
}
