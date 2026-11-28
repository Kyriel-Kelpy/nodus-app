import StarterKit from '@tiptap/starter-kit'
import { NodusImage } from './NodusImage'

/**
 * Extensions partagées par l'éditeur et le lecteur : mêmes règles de rendu des deux côtés.
 * Constante de module : l'éditeur n'est pas recréé à chaque rendu.
 * Liens et soulignement sont désactivés (non proposés dans cette première version).
 * Les images du contenu sont des références vers la table `images` (voir NodusImage).
 */
export const EDITOR_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: false,
    underline: false,
  }),
  NodusImage,
]
