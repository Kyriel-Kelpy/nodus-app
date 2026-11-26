export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour < 5) return 'Bonne nuit'
  if (hour < 12) return 'Bonjour'
  if (hour < 18) return 'Bon après-midi'
  return 'Bonsoir'
}