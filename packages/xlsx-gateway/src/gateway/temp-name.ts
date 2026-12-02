import { createHash } from 'node:crypto'
import { basename, dirname, join } from 'node:path'

/**
 * The longest single file name the common file systems accept: 255 bytes on
 * ext4 and APFS, 255 UTF-16 units on NTFS. A UTF-8 byte count is never smaller
 * than the UTF-16 unit count, so staying within 255 bytes fits all of them.
 */
export const MAX_FILE_NAME_BYTES = 255

const utf8Bytes = (text: string) => Buffer.byteLength(text, 'utf8')

/**
 * `name + suffix`, unless that is longer than a file system allows: a workbook
 * whose name already sits near the limit (about 80 Korean characters) would
 * otherwise fail every save with ENAMETOOLONG. The name part is then cut on a
 * code point boundary and tagged with a hash of the full name, so two long
 * names that share a beginning still get different names.
 *
 * Same rule as the app's atomic write (electron-utils temp-name), which this
 * package does not depend on: the CLI bundles it without electron-utils.
 */
export function boundedSiblingName(name: string, suffix: string): string {
  if (utf8Bytes(name) + utf8Bytes(suffix) <= MAX_FILE_NAME_BYTES) return name + suffix
  const tag = `~${createHash('sha256').update(name).digest('hex').slice(0, 8)}`
  const budget = MAX_FILE_NAME_BYTES - utf8Bytes(tag) - utf8Bytes(suffix)
  let kept = ''
  let used = 0
  for (const char of name) {
    const size = utf8Bytes(char)
    if (used + size > budget) break
    kept += char
    used += size
  }
  return kept + tag + suffix
}

/** A staging file beside `filePath` (same directory, so the final rename stays
 *  on one file system), its name bounded by `boundedSiblingName`. */
export function siblingTempPath(filePath: string, suffix: string): string {
  return join(dirname(filePath), boundedSiblingName(basename(filePath), suffix))
}
