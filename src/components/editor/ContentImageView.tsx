import { ImageOff } from 'lucide-react'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useImageUrl } from '../../hooks/useImageUrl'

interface ImageBodyProps {
  imageId: string
  alt: string
}

function ImageBody({ imageId, alt }: ImageBodyProps) {
  const image = useImageUrl(imageId)

  if (image.status === 'ready') {
    return (
      <img
        src={image.url}
        alt={alt}
        decoding="async"
        draggable={false}
        className="mx-auto block h-auto max-h-[32rem] max-w-full rounded-lg"
      />
    )
  }

  if (image.status === 'missing') return <MissingImage alt={alt} />

  return <span aria-hidden="true" className="block h-40 w-full animate-pulse rounded-lg bg-raised" />
}

function MissingImage({ alt }: { alt: string }) {
  return (
    <span
      role="img"
      aria-label={alt ? `Image introuvable : ${alt}` : 'Image introuvable'}
      className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-raised px-4 py-6 text-center text-sm text-faint"
    >
      <ImageOff size={20} aria-hidden="true" />
      <span>Image introuvable</span>
      {alt && <span className="break-words text-xs">{alt}</span>}
    </span>
  )
}

/** Rendu d'une image du contenu, dans l'éditeur comme dans la page de lecture de la carte. */
export function ContentImageView({ node, selected, editor }: NodeViewProps) {
  const imageId = typeof node.attrs.imageId === 'string' ? node.attrs.imageId : ''
  const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : ''

  return (
    <NodeViewWrapper
      data-drag-handle=""
      className={`nodus-image rounded-lg ${selected && editor.isEditable ? 'nodus-image-selected' : ''}`}
    >
      {imageId ? <ImageBody imageId={imageId} alt={alt} /> : <MissingImage alt={alt} />}
    </NodeViewWrapper>
  )
}
