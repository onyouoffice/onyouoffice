import { useEffect, useState } from 'react'
import type { UpdateUiState } from '../../shared/update-api'

export function useUpdateState(): UpdateUiState | null {
  const [state, setState] = useState<UpdateUiState | null>(null)
  useEffect(() => {
    // A live notification (including a channel reset) supersedes the initial read.
    let acceptSnapshot = true
    const off = window.aiOffice.onUpdateStateChanged?.((next) => {
      acceptSnapshot = false
      setState(next)
    })
    void window.aiOffice
      .getUpdateState?.()
      .then((snapshot) => {
        if (acceptSnapshot) setState(snapshot)
      })
      .catch(() => undefined)
    return () => {
      acceptSnapshot = false
      off?.()
    }
  }, [])
  return state
}
