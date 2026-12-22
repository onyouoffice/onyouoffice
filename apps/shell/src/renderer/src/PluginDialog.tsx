import { useRef, type ReactNode } from 'react'
import { useModalFocus } from './use-modal-focus'

/** The modal card the Plugins dialogs share */
export function PluginDialog({
  title,
  closeLabel,
  onClose,
  className,
  tag,
  children,
}: {
  title: string
  closeLabel: string
  onClose: () => void
  className?: string
  /** a small label after the title (Skill, Connector, Cloud drive) */
  tag?: string
  children: ReactNode
}) {
  const card = useRef<HTMLDivElement | null>(null)
  const closeBtn = useRef<HTMLButtonElement | null>(null)
  useModalFocus(card, closeBtn, onClose)
  return (
    <div className="plg-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`plg-dialog${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={card}
      >
        <div className="plg-dialog-head">
          <span className="plg-dialog-heading">
            <h3 className="plg-dialog-title">{title}</h3>
            {tag && <span className="plg-detail-tag">{tag}</span>}
          </span>
          <button
            type="button"
            className="plg-icon-btn"
            aria-label={closeLabel}
            ref={closeBtn}
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path
                d="m3.5 3.5 7 7m0-7-7 7"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
