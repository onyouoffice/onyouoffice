/**
 * @genoffice/odf2ooxml — local ODF filters in both directions.
 *
 * Import: .odt → .docx and .odp → .pptx (src/odt-docx.ts, src/odp-pptx.ts).
 * Export: .docx → .odt, .xlsx → .ods and .pptx → .odp (src/write/), each
 * producing an ODF 1.3 package whose container layout `validateOdfPackage`
 * checks on the raw bytes.
 *
 * Pure-function package: bytes in, bytes out; nothing here touches Electron
 * or the filesystem. Every filter follows the .ods import rule — a construct
 * that cannot be converted provably-correct is counted in `dropped` instead
 * of approximated into wrong markup.
 */

export { convertOdtToDocx, OdfConvertError, type OdtToDocxResult } from './odt-docx'
export { convertOdpToPptx, type OdpToPptxResult } from './odp-pptx'
export { MAX_ODF_PART_BYTES } from './odf'
export { convertDocxToOdt, type DocxToOdtResult } from './write/docx-odt'
export { convertXlsxToOds, type XlsxToOdsResult } from './write/xlsx-ods'
export { convertPptxToOdp, type PptxToOdpResult } from './write/pptx-odp'
export { toOpenFormula } from './write/formula'
export { validateOdfPackage, type OdfValidation } from './write/validate'
export { ODF_MIME } from './write/package'
