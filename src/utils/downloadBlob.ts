/** Délai avant de libérer l'URL temporaire : certains navigateurs lisent l'URL après le clic. */
const REVOKE_DELAY_MS = 30_000

/**
 * Déclenche le téléchargement d'un Blob sous le nom donné. L'URL `blob:` créée pour l'occasion
 * est révoquée peu après : elle ne reste pas en mémoire.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  }
}
