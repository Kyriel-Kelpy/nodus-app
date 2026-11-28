/** Taille lisible en français : « 850 o », « 12,4 Ko », « 3,2 Mo ». */
export function formatFileSize(bytes: number): string {
  const format = (value: number) =>
    value.toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 0 })
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${format(bytes / 1024)} Ko`
  if (bytes < 1024 * 1024 * 1024) return `${format(bytes / (1024 * 1024))} Mo`
  return `${format(bytes / (1024 * 1024 * 1024))} Go`
}
