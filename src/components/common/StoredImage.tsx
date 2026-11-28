import { ImageOff } from 'lucide-react'
import { useImageUrl } from '../../hooks/useImageUrl'

interface StoredImageProps {
  imageId: string
  alt: string
  /** Dimensions et ajustement (ex. « aspect-video w-full object-cover »), appliqués à l'image comme aux espaces réservés. */
  className?: string
  /** Ne rien afficher si l'image est introuvable (vignettes), au lieu d'un espace réservé. */
  hideWhenMissing?: boolean
}

/** Affiche une image stockée localement, avec un espace réservé pendant le chargement ou si elle est introuvable. */
export function StoredImage({ imageId, alt, className = '', hideWhenMissing = false }: StoredImageProps) {
  const image = useImageUrl(imageId)

  if (image.status === 'ready') {
    return <img src={image.url} alt={alt} decoding="async" className={className} />
  }

  if (image.status === 'missing') {
    if (hideWhenMissing) return null
    return (
      <span
        role="img"
        aria-label="Image introuvable"
        className={`grid place-items-center bg-raised text-faint ${className}`}
      >
        <ImageOff size={20} aria-hidden="true" />
      </span>
    )
  }

  return <span aria-hidden="true" className={`block animate-pulse bg-raised ${className}`} />
}
