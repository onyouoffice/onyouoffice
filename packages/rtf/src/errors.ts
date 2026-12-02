/** why an RTF import was refused: not RTF at all, or past the work caps */
export type RtfConvertErrorReason = 'not-rtf' | 'too-large'

export class RtfConvertError extends Error {
  constructor(readonly reason: RtfConvertErrorReason) {
    super(`RTF import failed: ${reason}`)
    this.name = 'RtfConvertError'
  }
}
