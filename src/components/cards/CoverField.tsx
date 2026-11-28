import { ImagePlus, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ACCEPTED_IMAGE_MIME_TYPES, IMAGE_LIMITS, storeImage } from '../../services/database'
import { buttonClasses } from '../../utils/buttonClasses'
import { StoredImage } from '../common/StoredImage'

const ACCEPT = ACCEPTED_IMAGE_MIME_TYPES.join(',')
const MAX_MEGABYTES = IMAGE_LIMITS.maxFileBytes / (1024 * 1024)

interface CoverFieldProps {
  /** Identifiant de l'image de couverture, ou null. */
  value: string | null
  onChange: (imageId: string | null) => void
  /** Signale un import en cours, pour que le formulaire n'enregistre pas avant la fin. */
  onBusyChange?: (busy: boolean) => void
  disabled?: boolean
}

/** Choix de la couverture d'une carte : importer, remplacer ou retirer une image. */
export function CoverField({ value, onChange, onBusyChange, disabled = false }: CoverFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const importCover = useAsyncAction(async (file: File) => (await storeImage(file)).id)
  const busy = importCover.isPending

  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Permet de choisir à nouveau le même fichier après l'avoir retiré.
    event.target.value = ''
    if (!file) return
    const result = await importCover.run(file)
    if (result.ok) onChange(result.value)
  }

  const handleRemove = () => {
    importCover.clearError()
    onChange(null)
  }

  const openPicker = () => inputRef.current?.click()
  const buttonsDisabled = disabled || busy

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(event) => void handleFileChange(event)}
      />

      {value ? (
        <div className="max-w-md space-y-3">
          <div className="overflow-hidden rounded-lg border border-line">
            <StoredImage
              imageId={value}
              alt="Aperçu de la couverture"
              className="block aspect-video w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={buttonsDisabled}
              onClick={openPicker}
              className={buttonClasses('secondary', 'sm')}
            >
              <ImagePlus size={14} aria-hidden="true" />
              {busy ? 'Import en cours…' : 'Remplacer'}
            </button>
            <button
              type="button"
              disabled={buttonsDisabled}
              onClick={handleRemove}
              className={buttonClasses('secondary', 'sm')}
            >
              <Trash2 size={14} aria-hidden="true" />
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={buttonsDisabled}
          onClick={openPicker}
          className="flex w-full max-w-md flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-4 py-8 text-sm text-muted transition-colors hover:border-gold/50 hover:text-ink disabled:pointer-events-none disabled:opacity-60"
        >
          <ImagePlus size={20} aria-hidden="true" />
          {busy ? 'Import en cours…' : 'Ajouter une image'}
        </button>
      )}

      {importCover.error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm text-ink"
        >
          {importCover.error}
        </p>
      )}

      <p className="mt-2 text-xs leading-relaxed text-faint">
        PNG, JPEG, WebP ou GIF, {MAX_MEGABYTES} Mo maximum. L’image est conservée sur cet appareil.
      </p>
    </div>
  )
}
