/**
 * Demande le stockage persistant. Sans cela, un navigateur peut évincer
 * IndexedDB lorsqu'il manque d'espace disque. Le résultat dépend du navigateur
 * (accordé automatiquement ou non) ; l'application fonctionne dans tous les cas.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}