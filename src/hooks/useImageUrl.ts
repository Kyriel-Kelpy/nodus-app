import { useEffect, useState } from 'react'
import {
  acquireImageUrl,
  releaseImageUrl,
  subscribeImageUrlInvalidation,
} from '../services/database/imageUrlCache'

export type ImageUrlState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'missing' }

interface Resolved {
  imageId: string
  url: string | null
}

/** URL affichable d'une image stockée localement, ou son état (chargement, introuvable). */
export function useImageUrl(imageId: string): ImageUrlState {
  const [resolved, setResolved] = useState<Resolved | null>(null)
  const [cacheVersion, setCacheVersion] = useState(0)

  useEffect(
    () =>
      subscribeImageUrlInvalidation(() => {
        setResolved(null)
        setCacheVersion((version) => version + 1)
      }),
    [],
  )

  useEffect(() => {
    let cancelled = false
    const entry = acquireImageUrl(imageId)
    void entry.promise.then((url) => {
      if (!cancelled) setResolved({ imageId, url })
    })
    return () => {
      cancelled = true
      releaseImageUrl(imageId, entry)
    }
  }, [imageId, cacheVersion])

  // Tant que le résultat ne correspond pas à l'image demandée, on est en chargement.
  if (resolved?.imageId !== imageId) return { status: 'loading' }
  return resolved.url ? { status: 'ready', url: resolved.url } : { status: 'missing' }
}
