const formatter = new Intl.DateTimeFormat('fr', { dateStyle: 'long', timeStyle: 'short' })

/** « 12 novembre 2026 à 14:30 ». Chaîne vide si la date est invalide. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date)
}