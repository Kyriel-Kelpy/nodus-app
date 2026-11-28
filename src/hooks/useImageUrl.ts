import { useEffect, useState } from 'react'
import { getImage } from '../services/database'

export type ImageUrlState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'missing' }

interface CacheEntry {
  promise: Promise<string | null>
  refs: number
}

/*
 * Une URL temporaire (blob:) par image, partagée entre tous les composants qui l'affichent,
 * et libérée quand plus aucun ne l'utilise. Ces URL ne sont jamais enregistrées : seul l'`id`
 * de l'image l'est.
 */
const entries = new Map<string, CacheEntry>()

function acquire(imageId: string): CacheEntry {
  let entry = entries.get(imageId)
  if (!entry) {
    const promise = getImage(imageId)
      .then((record) => (record ? URL.createObjectURL(record.blob) : null))
      .catch(() => null)
    entry = { promise, refs: 0 }
    entries.set(imageId, entry)
  }
  entry.refs += 1
  return entry
}

function release(imageId: string): void {
  const entry = entries.get(imageId)
  if (!entry) return
  entry.refs -= 1
  if (entry.refs > 0) return

  entries.delete(imageId)
  void entry.promise.then((url) => {
    if (url) URL.revokeObjectURL(url)
  })
}

interface Resolved {
  imageId: string
  url: string | null
}

/** URL affichable d'une image stockée localement, ou son état (chargement, introuvable). */
export function useImageUrl(imageId: string): ImageUrlState {
  const [resolved, setResolved] = useState<Resolved | null>(null)

  useEffect(() => {
    let cancelled = false
    const entry = acquire(imageId)
    void entry.promise.then((url) => {
      if (!cancelled) setResolved({ imageId, url })
    })
    return () => {
      cancelled = true
      release(imageId)
    }
  }, [imageId])

  // Tant que le résultat ne correspond pas à l'image demandée, on est en chargement.
  if (resolved?.imageId !== imageId) return { status: 'loading' }
  return resolved.url ? { status: 'ready', url: resolved.url } : { status: 'missing' }
}
