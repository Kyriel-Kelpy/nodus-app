const formatter = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

const UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

/** Transforme une date ISO en « il y a 2 heures », « hier », etc. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const diffSeconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000)
  const absolute = Math.abs(diffSeconds)

  for (const [unit, seconds] of UNITS) {
    if (absolute >= seconds) {
      return formatter.format(Math.round(diffSeconds / seconds), unit)
    }
  }
  return 'à l’instant'
}