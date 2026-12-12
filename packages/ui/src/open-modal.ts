/**
 * Whether a modal is open over the app (Settings, a confirm, onboarding):
 * Escape then belongs to it, so a chat composer or panel must not also stop
 * the answer running underneath.
 */
export const OPEN_MODAL_SELECTOR = '[aria-modal="true"], dialog[open]'

export function hasOpenModal(
  root: Pick<ParentNode, 'querySelector'> | undefined = typeof document === 'undefined'
    ? undefined
    : document,
): boolean {
  return !!root?.querySelector(OPEN_MODAL_SELECTOR)
}
