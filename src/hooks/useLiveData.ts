import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import type { DependencyList } from 'react'

export interface LiveData<T> {
  data: T | undefined
  isLoading: boolean
  error: Error | null
}

interface Snapshot<T> {
  key: string | null
  data: T | undefined
  error: Error | null
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

/**
 * Abonne un composant à une requête Dexie. `deps` ne doit contenir que des
 * valeurs primitives (identifiants, nombres) : elles forment la clé de la requête.
 */
export function useLiveData<T>(querier: () => Promise<T>, deps: DependencyList): LiveData<T> {
  const key = deps.map((dependency) => String(dependency)).join('\u0000')
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({
    key: null,
    data: undefined,
    error: null,
  })

  useEffect(() => {
    const subscription = liveQuery(querier).subscribe({
      next: (data) => setSnapshot({ key, data, error: null }),
      error: (error: unknown) => setSnapshot({ key, data: undefined, error: toError(error) }),
    })
    return () => subscription.unsubscribe()
    // Le querier est recréé à chaque rendu : seule la clé issue de `deps` relance l'abonnement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Tant que le résultat ne correspond pas à la clé courante, on est en chargement
  // (évite d'afficher brièvement les données de l'identifiant précédent).
  const isCurrent = snapshot.key === key
  return {
    data: isCurrent ? snapshot.data : undefined,
    isLoading: !isCurrent,
    error: isCurrent ? snapshot.error : null,
  }
}