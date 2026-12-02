/**
 * @genoffice/rtf — local RTF filters: .rtf → .docx and .docx → .rtf.
 * Pure functions: bytes in, bytes out; nothing here touches Electron or the
 * filesystem. A construct that cannot be converted is counted in `dropped`
 * instead of approximated into wrong markup.
 */

export {
  convertRtfToDocx,
  RtfConvertError,
  type RtfConvertErrorReason,
  type RtfToDocxResult,
} from './rtf-docx'
export { convertDocxToRtf, escapeRtfText, type DocxToRtfResult } from './docx-rtf'
export { parseRtf, type RtfDocument, type RtfParseLimits } from './parse'
