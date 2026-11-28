import { ReactNodeViewRenderer } from '@tiptap/react'
import Image from '@tiptap/extension-image'
import { ContentImageView } from './ContentImageView'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    storedImage: {
      /** Insère des images déjà stockées (table `images`), à la sélection ou à la position donnée. */
      insertStoredImages: (
        images: Array<{ imageId: string; alt?: string }>,
        position?: number,
      ) => ReturnType
    }
  }
}

/**
 * Image du contenu d'une carte. Le nœud reste nommé `image` (c'est ce que lit `collectContentImageIds`),
 * mais, contrairement à l'extension d'origine, il ne porte ni `src`, ni dimensions : uniquement
 * l'identifiant stable de l'image stockée (`imageId`) et son texte alternatif (`alt`).
 * Aucune URL (blob: ou autre) n'entre jamais dans le JSON : l'affichage la crée à la volée.
 */
export const NodusImage = Image.extend({
  addAttributes() {
    return {
      imageId: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-image-id') || null,
        renderHTML: (attributes: Record<string, unknown>) =>
          typeof attributes.imageId === 'string' && attributes.imageId !== ''
            ? { 'data-image-id': attributes.imageId }
            : {},
      },
      alt: {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('alt') ?? '',
        renderHTML: (attributes: Record<string, unknown>) => ({
          alt: typeof attributes.alt === 'string' ? attributes.alt : '',
        }),
      },
    }
  },

  // Seules les images portant un identifiant NODUS sont reconnues au collage : une `<img src="…">`
  // copiée depuis le web (URL distante ou data:) est ignorée et n'est donc jamais enregistrée.
  parseHTML() {
    return [{ tag: 'img[data-image-id]' }]
  },

  // Le raccourci Markdown `![alt](url)` créerait une image distante : désactivé.
  addInputRules() {
    return []
  },

  addCommands() {
    return {
      insertStoredImages:
        (images, position) =>
        ({ commands }) => {
          const nodes = images.map(({ imageId, alt }) => ({
            type: this.name,
            attrs: { imageId, alt: alt ?? '' },
          }))
          if (nodes.length === 0) return false
          return position === undefined
            ? commands.insertContent(nodes)
            : commands.insertContentAt(position, nodes)
        },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(ContentImageView)
  },
})
