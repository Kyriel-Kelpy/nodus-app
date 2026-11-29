import { getImage } from './imageService'

interface CacheEntry {
  promise: Promise<string | null>
  refs: number
}

const entries = new Map<string, CacheEntry>()
const invalidationListeners = new Set<() => void>()

export function acquireImageUrl(imageId: string): CacheEntry {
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

export function releaseImageUrl(imageId: string, entry: CacheEntry): void {
  entry.refs -= 1
  if (entry.refs > 0) return

  if (entries.get(imageId) === entry) entries.delete(imageId)
  void entry.promise.then((url) => {
    if (url) URL.revokeObjectURL(url)
  })
}

/** Invalide les URLs après remplacement de la base, notamment une restauration. */
export function invalidateImageUrlCache(): void {
  entries.clear()
  invalidationListeners.forEach((listener) => listener())
}

export function subscribeImageUrlInvalidation(listener: () => void): () => void {
  invalidationListeners.add(listener)
  return () => invalidationListeners.delete(listener)
}
