/**
 * Error boundaries for the PDF editor. Without one, a single exception thrown
 * while rendering unmounted the whole React tree and left a blank window.
 *
 * - EditorErrorBoundary wraps the editor root: it shows a short message with a
 *   Reload action instead of a white screen.
 * - PageLayerBoundary wraps the components drawn on one page (the page bitmap,
 *   the OCR text layer, drawings, links, form fields): a failure there costs
 *   that layer of that page only, with a Try again action.
 *
 * A boundary only catches errors thrown by components below it. The page markup
 * App renders inline is part of App's own render, so an exception there still
 * reaches the editor boundary.
 */
import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { useI18n } from './i18n/locale'

interface BoundaryProps {
  children?: ReactNode
  /** Rendered instead of the children after a render error; `reset` re-renders them */
  fallback: (reset: () => void) => ReactNode
  /** A change of this value clears a caught error (e.g. a new document) */
  resetKey?: unknown
  onError?: (error: unknown, info: ErrorInfo) => void
}

interface BoundaryState {
  failed: boolean
}

export class RenderErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('pdf: render error', error, info.componentStack)
    this.props.onError?.(error, info)
  }

  override componentDidUpdate(prev: BoundaryProps): void {
    if (this.state.failed && !Object.is(prev.resetKey, this.props.resetKey)) this.reset()
  }

  reset = (): void => {
    this.setState({ failed: false })
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children
  }
}

function EditorErrorFallback({ onReload }: { onReload: () => void }): ReactNode {
  const { t } = useI18n()
  return (
    <div className="app">
      <div className="pdf-placeholder">
        <div className="pdf-render-error" role="alert">
          <strong>{t('editorRenderErrorTitle')}</strong>
          <span>{t('editorRenderErrorBody')}</span>
          <button type="button" className="pdf-modal-btn primary" onClick={onReload}>
            {t('editorRenderErrorReload')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Editor root boundary. `onError` runs once the editor is gone (its in-memory
    edits with it); `onReload` defaults to reloading the view, which re-opens
    the same file through the main process. */
export function EditorErrorBoundary({
  children,
  onError,
  onReload = () => window.location.reload(),
}: {
  children?: ReactNode
  onError?: (error: unknown) => void
  onReload?: () => void
}): ReactNode {
  return (
    <RenderErrorBoundary
      fallback={() => <EditorErrorFallback onReload={onReload} />}
      {...(onError ? { onError: (error: unknown) => onError(error) } : {})}
    >
      {children}
    </RenderErrorBoundary>
  )
}

function PageErrorFallback({ layer, onRetry }: { layer: boolean; onRetry: () => void }): ReactNode {
  const { t } = useI18n()
  return (
    // the page underneath places text, starts edits and selects on click: a
    // click on this notice is for the notice only
    <div
      className={layer ? 'pdf-page-layer-error' : 'pdf-page-broken'}
      role="alert"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <span>{t(layer ? 'pageLayerRenderError' : 'pageRenderError')}</span>
      <button type="button" className="pdf-modal-btn" onClick={onRetry}>
        {t('pageRenderRetry')}
      </button>
    </div>
  )
}

/** Boundary for one component drawn on a page. `layer` false is the page
    bitmap itself (the fallback fills the page); true is an overlay (the
    fallback is a small notice in the page corner). */
export function PageLayerBoundary({
  children,
  layer = true,
  resetKey,
}: {
  children?: ReactNode
  layer?: boolean
  resetKey?: unknown
}): ReactNode {
  return (
    <RenderErrorBoundary
      resetKey={resetKey}
      fallback={(reset) => <PageErrorFallback layer={layer} onRetry={reset} />}
    >
      {children}
    </RenderErrorBoundary>
  )
}
