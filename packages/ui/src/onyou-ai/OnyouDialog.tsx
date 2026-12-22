import React from 'react'
import { createPortal } from 'react-dom'
import { useModalKeys } from '../modal-keys'
import { IconClose } from './shared'

/**
 * Modal frame shared by the Onyou AI dialogs: backdrop, Esc, Tab loop and
 * focus return through useModalKeys. `embedded` renders the same card in
 * place (dev preview) without the fixed backdrop. Otherwise it renders in the
 * body: the chat column contains fixed children, so the backdrop would dim
 * only that column.
 */
export function OnyouDialog({
  label,
  closeLabel,
  className = '',
  embedded = false,
  onClose,
  children,
}: {
  readonly label: string
  readonly closeLabel: string
  readonly className?: string
  readonly embedded?: boolean
  readonly onClose: () => void
  readonly children: React.ReactNode
}): React.JSX.Element {
  const keys = useModalKeys(onClose, { restoreFocus: !embedded })
  const frame = (
    <div
      // embedded (preview): no ref, so the hook neither moves focus nor traps Tab
      ref={embedded ? undefined : keys.ref}
      className={embedded ? 'oy-backdrop embedded' : 'oy-backdrop'}
      onKeyDown={keys.onKeyDown}
      onMouseDown={(e) => {
        if (!embedded && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={`oy-dialog ${className}`}
        role="dialog"
        aria-modal={!embedded}
        aria-label={label}
      >
        {children}
        {/* last in the DOM so the first control of the content takes the initial focus */}
        <button type="button" className="oy-dialog-x" aria-label={closeLabel} onClick={onClose}>
          <IconClose />
        </button>
      </div>
    </div>
  )
  return embedded ? frame : createPortal(frame, document.body)
}
