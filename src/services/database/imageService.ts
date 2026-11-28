import type { CardContent, CardRecord, ImageRecord } from '../../types/models'
import { generateId, nowIso } from '../../utils/id'
import { db } from './db'
import { DataError } from './errors'

export const IMAGE_LIMITS = {
  /** Taille maximale du fichier importé. */
  maxFileBytes: 10 * 1024 * 1024,
  /** Plus grand côté conservé, en pixels. */
  maxDimension: 1600,
  /** Qualité de recompression (JPEG et WebP). */
  outputQuality: 0.85,
  /** Délai avant qu'une image non référencée soit considérée comme abandonnée. */
  orphanGraceMs: 24 * 60 * 60 * 1000,
} as const

export const ACCEPTED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const

type AcceptedMimeType = (typeof ACCEPTED_IMAGE_MIME_TYPES)[number]

// ---------------------------------------------------------------------------
// Détection du format (sur le contenu réel du fichier, pas sur son nom ni son type déclaré)
// ---------------------------------------------------------------------------

function hasSignature(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value)
}

/** Format détecté d'après les premiers octets, ou null s'il n'est pas accepté (SVG compris). */
export function detectImageType(bytes: Uint8Array): AcceptedMimeType | null {
  if (hasSignature(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (hasSignature(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (
    hasSignature(bytes, [0x47, 0x49, 0x46, 0x38]) &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif'
  }
  if (hasSignature(bytes, [0x52, 0x49, 0x46, 0x46]) && hasSignature(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp'
  }
  return null
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle
  // Indisponible hors contexte sécurisé (https ou localhost) : on stocke alors sans dédoublonner.
  if (!subtle) return null
  const digest = await subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// ---------------------------------------------------------------------------
// Préparation de l'image (décodage, réduction éventuelle)
// ---------------------------------------------------------------------------

interface PreparedImage {
  blob: Blob
  mimeType: string
  width: number
  height: number
}

async function decodeImage(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Navigateur ne reconnaissant pas l'option : le comportement par défaut convient.
    return createImageBitmap(file)
  }
}

async function renderToBlob(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  type: string,
): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Contexte de dessin indisponible.')
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    return canvas.convertToBlob({ type, quality: IMAGE_LIMITS.outputQuality })
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Contexte de dessin indisponible.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Encodage impossible.'))),
      type,
      IMAGE_LIMITS.outputQuality,
    )
  })
}

/**
 * Décode l'image et la réduit à `maxDimension` si besoin. Les GIF (animés) et les images déjà
 * assez petites sont conservés tels quels.
 */
async function prepareImage(file: File, mimeType: AcceptedMimeType): Promise<PreparedImage> {
  let bitmap: ImageBitmap
  try {
    bitmap = await decodeImage(file)
  } catch {
    throw new DataError('INVALID_INPUT', 'Cette image est illisible ou corrompue.')
  }

  try {
    const { width, height } = bitmap
    const scale = Math.min(1, IMAGE_LIMITS.maxDimension / Math.max(width, height))

    if (mimeType === 'image/gif' || scale === 1) {
      return { blob: file.slice(0, file.size, mimeType), mimeType, width, height }
    }

    const targetWidth = Math.max(1, Math.round(width * scale))
    const targetHeight = Math.max(1, Math.round(height * scale))
    // JPEG reste JPEG ; PNG et WebP passent en WebP (transparence conservée).
    const wantedType = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/webp'

    let rendered: Blob
    try {
      rendered = await renderToBlob(bitmap, targetWidth, targetHeight, wantedType)
    } catch {
      throw new DataError('INVALID_INPUT', 'Impossible de préparer cette image.')
    }

    // Un navigateur sans encodeur WebP renvoie du PNG : on garde le type réellement produit.
    return { blob: rendered, mimeType: rendered.type || wantedType, width: targetWidth, height: targetHeight }
  } finally {
    bitmap.close()
  }
}

// ---------------------------------------------------------------------------
// Stockage
// ---------------------------------------------------------------------------

async function findImageByHash(hash: string): Promise<ImageRecord | undefined> {
  return db.images.where('hash').equals(hash).first()
}

function isConstraintError(error: unknown): boolean {
  return error instanceof Error && error.name === 'ConstraintError'
}

/**
 * Enregistre une image importée et retourne son enregistrement (dont l'`id` stable à référencer).
 * Refuse les formats non pris en charge et les fichiers trop lourds. Si le même fichier a déjà
 * été importé, l'image existante est réutilisée : aucune donnée binaire n'est dupliquée.
 */
export async function storeImage(file: File): Promise<ImageRecord> {
  if (file.size === 0) {
    throw new DataError('INVALID_INPUT', 'Ce fichier est vide.')
  }
  if (file.size > IMAGE_LIMITS.maxFileBytes) {
    const maxMegabytes = IMAGE_LIMITS.maxFileBytes / (1024 * 1024)
    throw new DataError('INVALID_INPUT', `L’image dépasse ${maxMegabytes} Mo.`)
  }

  const buffer = await file.arrayBuffer()
  const mimeType = detectImageType(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 16)))
  if (!mimeType) {
    throw new DataError(
      'INVALID_INPUT',
      'Format non pris en charge. Utilisez une image PNG, JPEG, WebP ou GIF.',
    )
  }

  const hash = await sha256Hex(buffer)
  if (hash) {
    const existing = await findImageByHash(hash)
    if (existing) return reuseImage(existing)
  }

  // Le traitement (asynchrone) se fait hors de toute transaction Dexie.
  const prepared = await prepareImage(file, mimeType)
  const record: ImageRecord = {
    id: generateId(),
    blob: prepared.blob,
    mimeType: prepared.mimeType,
    size: prepared.blob.size,
    width: prepared.width,
    height: prepared.height,
    hash,
    createdAt: nowIso(),
  }

  try {
    await db.images.add(record)
  } catch (error) {
    // Deux imports simultanés du même fichier : l'index unique protège, on réutilise le gagnant.
    if (hash && isConstraintError(error)) {
      const existing = await findImageByHash(hash)
      if (existing) return reuseImage(existing)
    }
    throw error
  }
  return record
}

/** Rafraîchit la date d'une image réutilisée, pour qu'un nettoyage ne la supprime pas sous nos pieds. */
async function reuseImage(existing: ImageRecord): Promise<ImageRecord> {
  const createdAt = nowIso()
  await db.images.update(existing.id, { createdAt })
  return { ...existing, createdAt }
}

export async function getImage(id: string): Promise<ImageRecord | undefined> {
  return db.images.get(id)
}

// ---------------------------------------------------------------------------
// Références et nettoyage
// ---------------------------------------------------------------------------

/** Identifiants des images utilisées dans un contenu TipTap (nœuds `image` portant un `imageId`). */
export function collectContentImageIds(content: CardContent): string[] {
  const ids = new Set<string>()

  const visit = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return
    const { type, attrs, content: children } = node as {
      type?: unknown
      attrs?: unknown
      content?: unknown
    }
    if (type === 'image' && typeof attrs === 'object' && attrs !== null) {
      const imageId = (attrs as { imageId?: unknown }).imageId
      if (typeof imageId === 'string' && imageId !== '') ids.add(imageId)
    }
    if (Array.isArray(children)) {
      for (const child of children) visit(child)
    }
  }

  visit(content)
  return [...ids]
}

/** Toutes les images qu'une carte référence : sa couverture et les images de son contenu. */
export function getCardImageIds(card: Pick<CardRecord, 'cover' | 'content'>): string[] {
  const ids = new Set<string>(collectContentImageIds(card.content))
  if (card.cover) ids.add(card.cover)
  return [...ids]
}

async function collectReferencedImageIds(): Promise<Set<string>> {
  const referenced = new Set<string>()
  await db.cards.each((card) => {
    for (const id of getCardImageIds(card)) referenced.add(id)
  })
  return referenced
}

/**
 * Supprime, parmi les images données, celles qu'aucune carte ne référence plus, et retourne
 * leur nombre. À appeler APRÈS l'écriture des cartes, dans la même transaction (qui doit
 * inclure `cards` et `images`) : une image encore utilisée ailleurs n'est jamais supprimée.
 */
export async function pruneUnreferencedImages(candidateIds: Iterable<string>): Promise<number> {
  const candidates = [...new Set(candidateIds)]
  if (candidates.length === 0) return 0

  const referenced = await collectReferencedImageIds()
  const removable = candidates.filter((id) => !referenced.has(id))
  await db.images.bulkDelete(removable)
  return removable.length
}

/**
 * Balayage des images abandonnées (importées puis jamais enregistrées dans une carte) :
 * supprime celles qui ne sont référencées nulle part et qui ont dépassé le délai de grâce.
 */
export async function pruneOrphanImages(now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - IMAGE_LIMITS.orphanGraceMs).toISOString()
  return db.transaction('rw', db.cards, db.images, async () => {
    const oldIds = await db.images.where('createdAt').below(cutoff).primaryKeys()
    return pruneUnreferencedImages(oldIds)
  })
}
