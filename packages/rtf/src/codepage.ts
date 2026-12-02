/**
 * RTF code pages → WHATWG TextDecoder labels. `\ansicpgN` sets the document
 * code page, a font's `\fcharsetN` (or `\cpgN`) overrides it for text in that
 * font. Pages the platform decoder does not know fall back to windows-1252,
 * which keeps every byte as some character instead of failing the import.
 */

const CODEPAGE_LABELS: Record<number, string> = {
  437: 'windows-1252',
  850: 'windows-1252',
  866: 'ibm866',
  874: 'windows-874',
  932: 'shift_jis',
  936: 'gbk',
  949: 'euc-kr',
  950: 'big5',
  1250: 'windows-1250',
  1251: 'windows-1251',
  1252: 'windows-1252',
  1253: 'windows-1253',
  1254: 'windows-1254',
  1255: 'windows-1255',
  1256: 'windows-1256',
  1257: 'windows-1257',
  1258: 'windows-1258',
  10000: 'macintosh',
  10001: 'shift_jis',
  10003: 'euc-kr',
  10007: 'x-mac-cyrillic',
  10008: 'gbk',
  10002: 'big5',
  20127: 'windows-1252',
  20866: 'koi8-r',
  28591: 'iso-8859-1',
  28592: 'iso-8859-2',
  28595: 'iso-8859-5',
  28597: 'iso-8859-7',
  65001: 'utf-8',
}

/** \fcharsetN → code page; 1 (DEFAULT_CHARSET) and unknown values defer to \ansicpg */
const CHARSET_CODEPAGES: Record<number, number> = {
  0: 1252,
  2: 1252,
  77: 10000,
  78: 932,
  79: 949,
  80: 936,
  81: 950,
  128: 932,
  129: 949,
  134: 936,
  136: 950,
  161: 1253,
  162: 1254,
  163: 1258,
  177: 1255,
  178: 1256,
  186: 1257,
  204: 1251,
  222: 874,
  238: 1250,
  254: 437,
  255: 850,
}

export function charsetCodepage(charset: number): number | undefined {
  return CHARSET_CODEPAGES[charset]
}

const decoders = new Map<number, InstanceType<typeof TextDecoder>>()

function decoderFor(codepage: number): InstanceType<typeof TextDecoder> {
  let decoder = decoders.get(codepage)
  if (!decoder) {
    const label = CODEPAGE_LABELS[codepage] ?? 'windows-1252'
    try {
      decoder = new TextDecoder(label)
    } catch {
      decoder = new TextDecoder('windows-1252')
    }
    decoders.set(codepage, decoder)
  }
  return decoder
}

export function decodeBytes(bytes: Uint8Array, codepage: number): string {
  if (bytes.length === 0) return ''
  return decoderFor(codepage).decode(bytes)
}

/** the code pages whose characters take a lead byte plus a trail byte */
export function isDoubleByte(codepage: number): boolean {
  return codepage === 932 || codepage === 936 || codepage === 949 || codepage === 950
}
