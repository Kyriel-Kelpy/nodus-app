import type { CardRecord, CardRelationRecord, ImageRecord, WorkspaceRecord } from '../../types/models'
import { db } from '../database/db'
import { getCardImageIds } from '../database/imageService'
import { ZipWriter, prepareZipEntry } from '../backup/zipWriter'
import { downloadBlob } from '../../utils/downloadBlob'

const SHARE_FORMAT = 'nodus-share-package'
const SHARE_VERSION = 1
const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const dateStamp = () => new Date().toISOString().slice(0, 10)
const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 80) || 'NODUS'

interface ExportSnapshot {
  workspace: WorkspaceRecord | null
  cards: CardRecord[]
  relations: CardRelationRecord[]
  images: ImageRecord[]
  externalRelations: CardRelationRecord[]
  externalHierarchy: Array<{ cardId: string; parentId: string }>
}

async function snapshot(cardId?: string, workspaceId?: string): Promise<ExportSnapshot> {
  return db.transaction('r', db.workspaces, db.cards, db.relations, db.images, async () => {
    const cards = workspaceId
      ? await db.cards.where('workspaceId').equals(workspaceId).toArray()
      : cardId ? [await db.cards.get(cardId)].filter((card): card is CardRecord => !!card) : []
    if (!cards.length) throw new Error('Aucune carte à exporter.')
    const ids = new Set(cards.map((card) => card.id))
    const relations = (await db.relations.toArray()).filter((relation) => ids.has(relation.sourceCardId) && ids.has(relation.targetCardId))
    const externalRelations = (await db.relations.toArray()).filter((relation) => ids.has(relation.sourceCardId) !== ids.has(relation.targetCardId))
    const externalHierarchy = cards.filter((card) => card.parentId && !ids.has(card.parentId)).map((card) => ({ cardId: card.id, parentId: card.parentId! }))
    const imageIds = new Set(cards.flatMap(getCardImageIds))
    const images = (await db.images.bulkGet([...imageIds])).filter((image): image is ImageRecord => !!image)
    const workspace = workspaceId ? await db.workspaces.get(workspaceId) ?? null : await db.workspaces.get(cards[0]!.workspaceId) ?? null
    return { workspace, cards, relations, images, externalRelations, externalHierarchy }
  })
}

function imageFiles(images: ImageRecord[]) {
  return images.map((image) => ({ image, file: `images/${image.id}.${image.mimeType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin'}` }))
}

export async function exportSharePackage(cardId?: string, workspaceId?: string) {
  const data = await snapshot(cardId, workspaceId)
  const files = imageFiles(data.images)
  const imageEntries = files.map(({ image, file }) => ({ id: image.id, file, mimeType: image.mimeType, size: image.size, width: image.width, height: image.height, hash: image.hash, createdAt: image.createdAt }))
  const payload = { workspace: data.workspace, cards: data.cards, relations: data.relations, externalRelations: data.externalRelations, externalHierarchy: data.externalHierarchy, images: imageEntries }
  const manifest = { app: 'NODUS', format: SHARE_FORMAT, formatVersion: SHARE_VERSION, createdAt: new Date().toISOString(), counts: { cards: data.cards.length, relations: data.relations.length, images: data.images.length }, externalRelations: data.externalRelations.length, externalHierarchy: data.externalHierarchy.length }
  const zip = new ZipWriter(new Date())
  const encoder = new TextEncoder()
  zip.add(await prepareZipEntry('share-manifest.json', encoder.encode(JSON.stringify(manifest, null, 2)), { compress: true }))
  zip.add(await prepareZipEntry('data.json', encoder.encode(JSON.stringify(payload, null, 2)), { compress: true }))
  for (const { image, file } of files) zip.add(await prepareZipEntry(file, image.blob))
  const filename = `${safeName(data.workspace?.name ?? data.cards[0]!.title)}-${dateStamp()}.nodus.zip`
  downloadBlob(zip.finish(), filename)
  return { externalRelations: data.externalRelations.length, externalHierarchy: data.externalHierarchy.length }
}

function contentHtml(node: unknown, images: Map<string, string>): string {
  if (!node || typeof node !== 'object') return ''
  const n = node as { type?: string; text?: string; attrs?: Record<string, unknown>; content?: unknown[]; marks?: Array<{type?: string; attrs?: Record<string, unknown>}> }
  if (n.type === 'text') {
    let text = esc(n.text ?? '')
    for (const mark of n.marks ?? []) {
      if (mark.type === 'bold') text = `<strong>${text}</strong>`
      else if (mark.type === 'italic') text = `<em>${text}</em>`
      else if (mark.type === 'underline') text = `<u>${text}</u>`
      else if (mark.type === 'strike') text = `<s>${text}</s>`
      else if (mark.type === 'link' && typeof mark.attrs?.href === 'string' && /^https?:/i.test(mark.attrs.href)) text = `<a href="${esc(mark.attrs.href)}">${text}</a>`
    }
    return text
  }
  const children = (n.content ?? []).map((child) => contentHtml(child, images)).join('')
  switch (n.type) {
    case 'doc': return children
    case 'paragraph': return `<p>${children || '&nbsp;'}</p>`
    case 'heading': return `<h${Math.min(6, Math.max(1, Number(n.attrs?.level) || 2))}>${children}</h${Math.min(6, Math.max(1, Number(n.attrs?.level) || 2))}>`
    case 'bulletList': return `<ul>${children}</ul>`
    case 'orderedList': return `<ol>${children}</ol>`
    case 'listItem': return `<li>${children}</li>`
    case 'blockquote': return `<blockquote>${children}</blockquote>`
    case 'horizontalRule': return '<hr>'
    case 'hardBreak': return '<br>'
    case 'image': {
      const id = typeof n.attrs?.imageId === 'string' ? n.attrs.imageId : ''
      const src = images.get(id)
      return src ? `<figure><img src="${src}" alt="${esc(typeof n.attrs?.alt === 'string' ? n.attrs.alt : '')}"></figure>` : '<p>[Image indisponible]</p>'
    }
    default: return children
  }
}

async function printDocument(popup: Window, title: string, cards: CardRecord[], workspace: WorkspaceRecord | null, images: ImageRecord[], relations: CardRelationRecord[], spaceMode: boolean) {
  const imageUrls = new Map<string, string>()
  for (const image of images) imageUrls.set(image.id, `data:${image.mimeType};base64,${await blobBase64(image.blob)}`)
  const cardsHtml = cards.map((card) => {
    const cover = card.cover && imageUrls.get(card.cover) ? `<img class="cover" src="${imageUrls.get(card.cover)}" alt="">` : ''
    return `<section class="card"><h2>${esc(card.title)}</h2><p class="meta">${esc(card.type)}${card.description ? ` · ${esc(card.description)}` : ''}</p>${cover}${contentHtml(card.content, imageUrls)}<h3>Relations internes</h3><ul>${relations.filter((r) => r.sourceCardId === card.id || r.targetCardId === card.id).map((r) => `<li>${esc(r.label || 'Relation')} — ${esc(cards.find((c) => c.id === (r.sourceCardId === card.id ? r.targetCardId : r.sourceCardId))?.title ?? '')}</li>`).join('')}</ul></section>`
  }).join('')
  const toc = spaceMode ? `<section class="toc"><h2>Sommaire</h2><ol>${cards.map((card, i) => `<li>${i + 1}. ${esc(card.title)}</li>`).join('')}</ol></section>` : ''
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{margin:18mm}body{font:11pt/1.55 system-ui,sans-serif;color:#222}h1,h2,h3{break-after:avoid}h1{font-size:28pt}h2{font-size:20pt;border-bottom:1px solid #bbb;padding-bottom:6px}.cover{max-width:100%;max-height:240px;object-fit:contain}img{max-width:100%;height:auto}figure{margin:1em 0}.card,.toc{break-before:page}.meta{color:#555}ul,ol{padding-left:1.5em}a{color:inherit}blockquote{border-left:3px solid #aaa;padding-left:1em;color:#555}</style></head><body><header><h1>${esc(title)}</h1>${workspace ? `<p>${esc(workspace.description)}</p>` : ''}<p>${cards.length} carte(s) · Export NODUS · ${dateStamp()}</p></header>${toc}${cardsHtml}<script>window.onload=()=>setTimeout(()=>window.print(),400)</script></body></html>`
  popup.document.open(); popup.document.write(html); popup.document.close()
}

function blobBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function exportCardPdf(cardId: string) {
  const popup = window.open('', '_blank')
  if (!popup) throw new Error('Autorisez les fenêtres contextuelles pour générer le PDF.')
  try {
    const data = await snapshot(cardId)
    await printDocument(popup, data.cards[0]!.title, data.cards, data.workspace, data.images, data.relations, false)
  } catch (error) { popup.close(); throw error }
}

export async function exportWorkspacePdf(workspaceId: string) {
  const popup = window.open('', '_blank')
  if (!popup) throw new Error('Autorisez les fenêtres contextuelles pour générer le PDF.')
  try {
    const data = await snapshot(undefined, workspaceId)
    const cards = [...data.cards].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    await printDocument(popup, data.workspace?.name ?? 'Espace NODUS', cards, data.workspace, data.images, data.relations, true)
  } catch (error) { popup.close(); throw error }
}
