import { ACCENT_COLORS, CARD_TYPES } from '../../types/models'
import type { CardRecord, CardRelationRecord, ImageRecord, WorkspaceRecord } from '../../types/models'
import { db } from '../database/db'
import { detectImageType } from '../database/imageService'
import { ZipReader } from '../backup/zipReader'
import { RESTORE_LIMITS, RestoreError } from '../backup/restoreFormat'
import { generateId, nowIso } from '../../utils/id'

const FORMAT = 'nodus-share-package'
const VERSION = 1
type Raw = Record<string, unknown>
export interface SharePreview { kind: 'card' | 'workspace'; name: string; cards: number; images: number; relations: number; externalRelations: number; externalHierarchy: number }
interface Prepared { preview: SharePreview; workspace: WorkspaceRecord | null; cards: CardRecord[]; relations: CardRelationRecord[]; images: ImageRecord[] }
const record = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max = 10000): v is string => typeof v === 'string' && v.length <= max
const date = (v: unknown): v is string => text(v, 50) && !Number.isNaN(Date.parse(v))
const id = (v: unknown): v is string => text(v, 200) && v.length > 0 && !Array.from(v).some((char) => { const code = char.charCodeAt(0); return code <= 31 || code === 127 })
function fail(message: string): never { throw new RestoreError('INVALID_DATA', message) }
function readContent(value: unknown): unknown {
  if (value === null) return null
  if (!record(value)) fail('Contenu de carte invalide.')
  return value
}
function remapContent(value: unknown, images: Map<string, string>): unknown {
  if (Array.isArray(value)) return value.map((v) => remapContent(v, images))
  if (!record(value)) return value
  const out: Raw = {}
  for (const [key, child] of Object.entries(value)) out[key] = remapContent(child, images)
  if (out.type === 'image' && record(out.attrs) && typeof out.attrs.imageId === 'string') {
    out.attrs = { ...out.attrs, imageId: images.get(out.attrs.imageId) ?? out.attrs.imageId }
  }
  return out
}
async function prepare(file: Blob): Promise<Prepared> {
  const zip = await ZipReader.open(file)
  const manifestEntry = zip.find('share-manifest.json'), dataEntry = zip.find('data.json')
  if (!manifestEntry || !dataEntry) throw new RestoreError('NOT_A_NODUS_BACKUP', 'Cette archive ne contient pas un paquet partageable NODUS.')
  const manifestBytes = await zip.readBytes(manifestEntry, RESTORE_LIMITS.maxManifestBytes)
  const dataBytes = await zip.readBytes(dataEntry, RESTORE_LIMITS.maxDataBytes)
  let manifest: unknown, payload: unknown
  try { manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes)); payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(dataBytes)) } catch { fail('Le manifeste ou les données JSON sont illisibles.') }
  if (!record(manifest) || manifest.app !== 'NODUS' || manifest.format !== FORMAT || manifest.formatVersion !== VERSION) throw new RestoreError('UNSUPPORTED_VERSION', 'Format de paquet NODUS non pris en charge.')
  if (!record(payload) || !Array.isArray(payload.cards) || !Array.isArray(payload.relations) || !Array.isArray(payload.images) || !record(payload.workspace)) fail('Structure du paquet invalide.')
  if (!record(manifest.counts) || manifest.counts.cards !== payload.cards.length || manifest.counts.relations !== payload.relations.length || manifest.counts.images !== payload.images.length) fail('Les quantités du manifeste ne correspondent pas aux données.')
  const sourceWorkspace = payload.workspace as Raw
  if (!id(sourceWorkspace.id) || !text(sourceWorkspace.name, 120) || !text(sourceWorkspace.description, 2000) || !ACCENT_COLORS.includes(sourceWorkspace.color as never) || !date(sourceWorkspace.createdAt) || !date(sourceWorkspace.updatedAt)) fail('Métadonnées de l’espace invalides.')
  if (payload.cards.length === 0 || payload.cards.length > 10000) fail('Nombre de cartes invalide.')
  const oldCards = new Map<string, Raw>()
  for (const raw of payload.cards) {
    if (!record(raw) || !id(raw.id) || oldCards.has(raw.id) || raw.workspaceId !== sourceWorkspace.id || !id(raw.workspaceId) || (raw.parentId !== null && !id(raw.parentId)) || !text(raw.title, 500) || !text(raw.description, 2000) || !CARD_TYPES.includes(raw.type as never) || (raw.color !== null && !ACCENT_COLORS.includes(raw.color as never)) || (raw.cover !== null && !id(raw.cover)) || typeof raw.isFavorite !== 'boolean' || !date(raw.createdAt) || !date(raw.updatedAt) || (raw.lastViewedAt !== null && !date(raw.lastViewedAt))) fail('Une carte contient des champs invalides.')
    raw.content = readContent(raw.content); oldCards.set(raw.id, raw)
  }
  const externalParents = new Set<string>()
  if (Array.isArray(payload.externalHierarchy)) for (const item of payload.externalHierarchy) { if (!record(item) || !id(item.cardId) || !id(item.parentId) || !oldCards.has(item.cardId)) fail('Référence hiérarchique externe invalide.'); externalParents.add(item.cardId) }
  for (const [cardId, card] of oldCards) if (card.parentId !== null && !oldCards.has(card.parentId as string) && !externalParents.has(cardId)) fail('Référence hiérarchique invalide.')
  const oldImages = new Map<string, ImageRecord>()
  for (const raw of payload.images) {
    if (!record(raw) || !id(raw.id) || oldImages.has(raw.id) || !text(raw.file, 512) || !raw.file.startsWith('images/') || !text(raw.mimeType, 100) || !Number.isSafeInteger(raw.size) || (raw.size as number) <= 0 || (raw.size as number) > RESTORE_LIMITS.maxImageBytes || !Number.isSafeInteger(raw.width) || (raw.width as number) <= 0 || !Number.isSafeInteger(raw.height) || (raw.height as number) <= 0 || (raw.hash !== null && !/^[a-f0-9]{64}$/i.test(String(raw.hash))) || !date(raw.createdAt)) fail('Métadonnées d’image invalides.')
    const entry = zip.find(raw.file)
    if (!entry || entry.size !== raw.size) fail('Fichier image manquant ou taille incorrecte.')
    const loaded = await zip.readBlob(entry, raw.mimeType, RESTORE_LIMITS.maxImageBytes)
    const actualMime = detectImageType(loaded.head)
    if (!actualMime || actualMime !== raw.mimeType || loaded.blob.size !== raw.size) fail('Format ou taille d’image non valide.')
    oldImages.set(raw.id, { id: raw.id, blob: loaded.blob, mimeType: actualMime, size: loaded.blob.size, width: raw.width as number, height: raw.height as number, hash: raw.hash as string | null, createdAt: raw.createdAt })
  }
  const cardsImages = new Set<string>()
  for (const card of oldCards.values()) {
    if (card.cover && !oldImages.has(card.cover as string)) fail('Couverture référencée absente du paquet.')
    if (card.cover) cardsImages.add(card.cover as string)
    const scan = (v: unknown): void => { if (Array.isArray(v)) v.forEach(scan); else if (record(v)) { if (v.type === 'image' && record(v.attrs) && typeof v.attrs.imageId === 'string') { if (!oldImages.has(v.attrs.imageId)) fail('Image intégrée référencée absente du paquet.'); cardsImages.add(v.attrs.imageId) } Object.values(v).forEach(scan) } }
    scan(card.content)
  }
  const relations: CardRelationRecord[] = []
  const relationIds = new Set<string>()
  for (const raw of payload.relations) {
    if (!record(raw) || !id(raw.id) || relationIds.has(raw.id) || !id(raw.sourceCardId) || !id(raw.targetCardId) || raw.sourceCardId === raw.targetCardId || !oldCards.has(raw.sourceCardId) || !oldCards.has(raw.targetCardId) || !text(raw.label, 500) || !date(raw.createdAt)) fail('Relation interne invalide.')
    relationIds.add(raw.id); relations.push(raw as unknown as CardRelationRecord)
  }
  const imageList = [...oldImages.values()]
  const cards = [...oldCards.values()] as unknown as CardRecord[]
  return { preview: { kind: cards.length === 1 ? 'card' : 'workspace', name: sourceWorkspace.name, cards: cards.length, images: imageList.length, relations: relations.length, externalRelations: Array.isArray(payload.externalRelations) ? payload.externalRelations.length : 0, externalHierarchy: Array.isArray(payload.externalHierarchy) ? payload.externalHierarchy.length : 0 }, workspace: sourceWorkspace as unknown as WorkspaceRecord, cards, relations, images: imageList }
}
export async function previewShareImport(file: Blob): Promise<SharePreview> { return (await prepare(file)).preview }
export async function applyShareImport(file: Blob, mode: 'card' | 'workspace', destinationWorkspaceId?: string): Promise<{ workspaceId: string; cards: number; images: number; relations: number }> {
  const prepared = await prepare(file)
  if (mode === 'card' && !destinationWorkspaceId) fail('Choisissez un espace de destination.')
  const now = nowIso(), workspaceId = mode === 'workspace' ? generateId() : destinationWorkspaceId!
  const cardIds = new Map(prepared.cards.map((card) => [card.id, generateId()]))
  const imageIds = new Map<string, string>()
  await db.transaction('rw', db.workspaces, db.cards, db.relations, db.images, async () => {
    if (mode === 'workspace') await db.workspaces.add({ ...prepared.workspace!, id: workspaceId, createdAt: now, updatedAt: now })
    else if (!(await db.workspaces.get(workspaceId))) fail('Espace de destination introuvable.')
    const images: ImageRecord[] = []
    for (const image of prepared.images) {
      const existing = image.hash ? await db.images.where('hash').equals(image.hash).first() : undefined
      const newId = existing?.id ?? generateId(); imageIds.set(image.id, newId)
      if (!existing) images.push({ ...image, id: newId, createdAt: now })
    }
    if (images.length) await db.images.bulkAdd(images)
    const cards = prepared.cards.map((card) => ({ ...card, id: cardIds.get(card.id)!, workspaceId, parentId: card.parentId ? cardIds.get(card.parentId) ?? null : null, cover: card.cover ? imageIds.get(card.cover) ?? null : null, content: remapContent(card.content, imageIds) as CardRecord['content'], isFavorite: false, lastViewedAt: null, createdAt: now, updatedAt: now }))
    await db.cards.bulkAdd(cards)
    const relations = prepared.relations.map((r) => ({ ...r, id: generateId(), sourceCardId: cardIds.get(r.sourceCardId)!, targetCardId: cardIds.get(r.targetCardId)! , createdAt: now }))
    if (relations.length) await db.relations.bulkAdd(relations)
    if (mode === 'card') await db.workspaces.update(workspaceId, { updatedAt: now })
  })
  return { workspaceId, cards: prepared.cards.length, images: prepared.images.length, relations: prepared.relations.length }
}
