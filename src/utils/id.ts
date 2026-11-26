/** Identifiant stable et opaque (UUID v4 quand l'API est disponible). */
export function generateId(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Repli pour les contextes non sécurisés : 128 bits aléatoires.
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Date courante au format ISO 8601 (UTC). */
export function nowIso(): string {
  return new Date().toISOString()
}