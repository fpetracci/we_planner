import { useEffect } from 'react'
import type { Undo } from '../data/repo.ts'

export interface UndoAction {
  message: string
  undo: Undo
}

/** Short-lived notice with an Undo button, shown after a destructive action. */
export function UndoToast({ action, onDone }: { action: UndoAction; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 6000)
    return () => clearTimeout(timer)
  }, [action, onDone])

  return (
    <div className="toast" role="status">
      <span>{action.message}</span>
      <button className="ghost" onClick={() => action.undo().then(onDone)}>Undo</button>
    </div>
  )
}
