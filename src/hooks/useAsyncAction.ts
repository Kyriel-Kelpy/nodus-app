import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError } from '../utils/describeError'

export type ActionResult<T> = { ok: true; value: T } | { ok: false }

/**
 * Enveloppe une action asynchrone (enregistrer, supprimer…) avec son état
 * « en cours » et son message d'erreur. Bloque les exécutions simultanées.
 */
export function useAsyncAction<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const actionRef = useRef(action)
  const runningRef = useRef(false)

  useEffect(() => {
    actionRef.current = action
  })

  const run = useCallback(async (...args: Args): Promise<ActionResult<Result>> => {
    if (runningRef.current) return { ok: false }
    runningRef.current = true
    setIsPending(true)
    setError(null)
    try {
      return { ok: true, value: await actionRef.current(...args) }
    } catch (caught) {
      setError(describeError(caught))
      return { ok: false }
    } finally {
      runningRef.current = false
      setIsPending(false)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return { run, isPending, error, clearError }
}