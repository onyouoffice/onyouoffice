/**
 * RTF tokenizer: bytes in, a flat token list out. Text stays raw bytes — it
 * is decoded later with whatever code page is active at that point, so a
 * double-byte character whose bytes arrive as `\'hh\'hh` (or whose trail byte
 * is a literal `\`, `{` or `}` escaped by the writer) decodes as one unit.
 */

import { RtfConvertError } from './errors'

export type Token =
  | { t: 'open' }
  | { t: 'close' }
  /** control word: `\name` with an optional signed numeric parameter */
  | { t: 'word'; name: string; param: number | null }
  /** control symbol: `\` followed by one non-letter (`\~`, `\-`, `\*` …) */
  | { t: 'symbol'; ch: string }
  /** literal bytes: plain text, `\'hh`, and the escaped `\\` `\{` `\}` */
  | { t: 'bytes'; bytes: Uint8Array; hex?: boolean }
  /** `\binN` payload */
  | { t: 'bin'; bytes: Uint8Array }

const BACKSLASH = 0x5c
const OPEN = 0x7b
const CLOSE = 0x7d
const CR = 0x0d
const LF = 0x0a

function isLetter(byte: number): boolean {
  return (byte >= 0x61 && byte <= 0x7a) || (byte >= 0x41 && byte <= 0x5a)
}

function isDigit(byte: number): boolean {
  return byte >= 0x30 && byte <= 0x39
}

function hexValue(byte: number): number {
  if (byte >= 0x30 && byte <= 0x39) return byte - 0x30
  if (byte >= 0x61 && byte <= 0x66) return byte - 0x57
  if (byte >= 0x41 && byte <= 0x46) return byte - 0x37
  return -1
}

/** control words longer than this are malformed; the spec caps them at 32 letters */
const MAX_WORD = 32

/** tokens one document may produce before the import is refused as too large */
export const MAX_TOKENS = 20_000_000

export function tokenize(input: Uint8Array, maxTokens = MAX_TOKENS): Token[] {
  const out: Token[] = []
  let index = 0
  const length = input.length
  while (index < length) {
    if (out.length >= maxTokens) throw new RtfConvertError('too-large')
    const byte = input[index]
    if (byte === OPEN) {
      out.push({ t: 'open' })
      index++
    } else if (byte === CLOSE) {
      out.push({ t: 'close' })
      index++
    } else if (byte === BACKSLASH) {
      index++
      if (index >= length) break
      const next = input[index]
      if (isLetter(next)) {
        const start = index
        while (index < length && isLetter(input[index]) && index - start < MAX_WORD) index++
        const name = String.fromCharCode(...input.subarray(start, index))
        let param: number | null = null
        let negative = false
        if (index < length && input[index] === 0x2d && isDigit(input[index + 1] ?? 0)) {
          negative = true
          index++
        }
        if (index < length && isDigit(input[index])) {
          let value = 0
          let digits = 0
          while (index < length && isDigit(input[index])) {
            // parameters are 16/32-bit; clamp absurd digit runs instead of overflowing
            if (digits < 10) value = value * 10 + (input[index] - 0x30)
            digits++
            index++
          }
          param = negative ? -value : value
        }
        // a single space delimits the control word and belongs to it
        if (index < length && input[index] === 0x20) index++
        if (name === 'bin' && param !== null && param > 0) {
          const end = Math.min(length, index + param)
          out.push({ t: 'word', name, param })
          out.push({ t: 'bin', bytes: input.subarray(index, end) })
          index = end
          continue
        }
        out.push({ t: 'word', name, param })
      } else if (next === 0x27) {
        // \'hh
        const high = hexValue(input[index + 1] ?? 0)
        const low = hexValue(input[index + 2] ?? 0)
        if (high >= 0 && low >= 0) {
          out.push({ t: 'bytes', bytes: Uint8Array.of(high * 16 + low), hex: true })
          index += 3
        } else {
          index++
        }
      } else if (next === BACKSLASH || next === OPEN || next === CLOSE) {
        out.push({ t: 'bytes', bytes: Uint8Array.of(next) })
        index++
      } else if (next === CR || next === LF) {
        // a backslash before a line break is an old spelling of \par
        out.push({ t: 'word', name: 'par', param: null })
        index++
      } else {
        out.push({ t: 'symbol', ch: String.fromCharCode(next) })
        index++
      }
    } else if (byte === CR || byte === LF) {
      index++
    } else {
      const start = index
      while (index < length) {
        const value = input[index]
        if (
          value === BACKSLASH ||
          value === OPEN ||
          value === CLOSE ||
          value === CR ||
          value === LF
        )
          break
        index++
      }
      out.push({ t: 'bytes', bytes: input.subarray(start, index) })
    }
  }
  return out
}
