import { useCallback, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { storeImage } from '../../services/database'
import { describeError } from '../../utils/describeError'

/**
 * Importe des fichiers image via `storeImage` (IndexedDB), puis les insère dans l'éditeur en une
 * seule opération (un seul pas d'historique). Seul l'identifiant de l'image entre dans le document.
 */
export function useImageInsertion(getEditor: () => Editor | null) {
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const insertFiles = useCallback(
    async (files: File[], position?: number): Promise<void> => {
      if (files.length === 0) return
      setError(null)
      setPending((count) => count + 1)

      try {
        const stored: Array<{ imageId: string }> = []
        const failures: string[] = []
        // Séquentiel : deux fichiers identiques sélectionnés ensemble sont dédoublonnés proprement.
        for (const file of files) {
          try {
            stored.push({ imageId: (await storeImage(file)).id })
          } catch (caught) {
            failures.push(describeError(caught))
          }
        }

        const editor = getEditor()
        if (stored.length > 0 && editor && !editor.isDestroyed && editor.isEditable) {
          const target =
            position === undefined ? undefined : Math.min(position, editor.state.doc.content.size)
          editor.chain().focus().insertStoredImages(stored, target).run()
        }

        if (failures.length > 0) {
          const [first] = failures
          setError(
            files.length === 1
              ? first
              : `${failures.length} image(s) sur ${files.length} n’ont pas pu être ajoutées. ${first}`,
          )
        }
      } finally {
        setPending((count) => count - 1)
      }
    },
    [getEditor],
  )

  const clearError = useCallback(() => setError(null), [])

  return { insertFiles, isBusy: pending > 0, error, clearError }
}
