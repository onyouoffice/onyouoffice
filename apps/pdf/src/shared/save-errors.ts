/** Thrown by main as is; the renderer finds the code before the colon and shows its own language */
export const FORM_FIELD_LOST =
  'save-form-field-lost: a PDF form field could not be identified; no changes were saved'

type SaveErrorText = (
  key: 'saveVerifyFailed' | 'saveFormFieldLost',
  params?: Record<string, string>,
) => string

/** Localize known structured main-process errors; other messages pass through raw */
export function friendlySaveError(error: string, t: SaveErrorText): string {
  const verify = /save-verify-failed pages=([\d,]+)/.exec(error)
  if (verify) return t('saveVerifyFailed', { pages: verify[1]!.split(',').join(', ') })
  if (error.includes('save-form-field-lost')) return t('saveFormFieldLost')
  return error
}
