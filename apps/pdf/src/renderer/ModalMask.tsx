import type { ReactNode } from 'react'
import { useModalDialog } from './modal-dialog'

/** Inline PDF dialogs use their visible title as their accessible name. */
export function ModalMask({
  labelledBy,
  onCancel,
  escape,
  children,
}: {
  labelledBy: string
  onCancel: () => void
  escape?: boolean
  children: ReactNode
}) {
  const ref = useModalDialog(onCancel, { escape })
  return (
    <div
      ref={ref}
      className="pdf-modal-mask"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={onCancel}
    >
      {children}
    </div>
  )
}
