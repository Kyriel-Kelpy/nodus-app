import { ACCENT_COLORS, CARD_TYPES } from '../../types/models'
import type {
  AccentColor,
  CardContent,
  CardRecord,
  CardRelationRecord,
  CardType,
  ImageRecord,
  WorkspaceRecord,
} from '../../types/models'
import { ACCEPTED_IMAGE_MIME_TYPES, detectImageType, getCardImageIds } from '../database/imageService'
import { LIMITS } from '../database/validation'
import { BACKUP_APP_NAME, BACKUP_FILES, BACKUP_FORMAT_VERSION } from './backupFormat'
import type { BackupImageEntry, BackupManifest, BackupWarning } from './backupFormat'
import { RESTORE_LIMITS, RestoreError } from './restoreFormat'
import type {
  RestoreErrorCode,
  RestoreIssue,
  RestoreOptions,
  RestorePayload,
  RestoreWarning,
} from './restoreFormat'
import { ZipReader, isSafeArchivePath } from './zipReader'

/*
 * Lecture d'une archive de sauvegarde et validation complète, SANS accès à la base de données.
 *
 * Étapes, de la moins coûteuse à la plus coûteuse (une archive invalide échoue le plus tôt possible) :
 *   1. ZIP : structure, chemins, tailles (zipReader.ts)
 *   2. manifeste : application, version du format, comptes, fichiers
 *   3. data.json : forme de chaque enregistrement (champs connus uniquement, types, limites)
 *   4. références : espaces, hiérarchie (même espace, pas de cycle), relations, images
 *   5. fichiers image : présence, somme de contrôle, format réel, taille
 *
 * Les enregistrements retournés sont reconstruits champ par champ : un champ inconnu de ce lecteur
 * (ajout compatible d'une version plus récente) est ignoré, jamais recopié dans la base.
 */

type Raw = Record<string, unknown>

const MAX_REPORTED_WARNINGS = RESTORE_LIMITS.maxIssues
const MAX_MANIFEST_WARNINGS = 500
const MAX_IMAGE_DIMENSION = 1_000_000
const HASH_PATTERN = /^[0-9a-f]{64}$/i

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 40 && !Number.isNaN(Date.parse(value))
}

function isValidId(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > RESTORE_LIMITS.maxIdLength) return false
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code < 0x20 || code === 0x7f) return false
  }
  return true
}

function plural(count: number, one: string, many: string): string {
  return count > 1 ? many : one
}

// ---------------------------------------------------------------------------
// Collecte des problèmes
// ---------------------------------------------------------------------------

class IssueCollector {
  readonly issues: RestoreIssue[] = []
  count = 0

  add(issue: RestoreIssue): void {
    this.count += 1
    if (this.issues.length < RESTORE_LIMITS.maxIssues) this.issues.push(issue)
  }

  /** Lève l'erreur si au moins un problème a été relevé. */
  throwIfAny(code: RestoreErrorCode, summary: string): void {
    if (this.count === 0) return
    const first = this.issues[0]!.message
    const others = this.count - 1
    const more = others > 0 ? ` (${others} ${plural(others, 'autre problème', 'autres problèmes')} non détaillé${plural(others, '', 's')} ici)` : ''
    throw new RestoreError(code, `${summary} ${first}${more}`, this.issues, this.count)
  }
}

// ---------------------------------------------------------------------------
// Lecture champ par champ d'un enregistrement
// ---------------------------------------------------------------------------

type IssueRef = Omit<RestoreIssue, 'message'>

/**
 * Lecteur de champs d'un enregistrement brut. Chaque champ invalide ajoute un problème précis ;
 * `isValid()` dit si l'enregistrement peut être gardé.
 */
function recordReader(raw: Raw, label: string, ref: IssueRef, issues: IssueCollector) {
  let valid = true
  const fail = (key: string, expectation: string): void => {
    valid = false
    issues.add({ ...ref, message: `${label} : ${expectation} (champ « ${key} »).` })
  }

  return {
    isValid: () => valid,

    id(key: string): string {
      const value = raw[key]
      if (isValidId(value)) return value
      fail(key, 'identifiant absent ou invalide')
      return ''
    },

    nullableId(key: string): string | null {
      const value = raw[key]
      if (value === null) return null
      if (isValidId(value)) return value
      fail(key, 'identifiant invalide (texte ou null attendu)')
      return null
    },

    text(key: string, maxLength: number, required: boolean): string {
      const value = raw[key]
      if (typeof value === 'string' && value.length <= maxLength && (!required || value.trim().length > 0)) {
        return value
      }
      fail(
        key,
        required
          ? `texte non vide de ${maxLength} caractères au plus attendu`
          : `texte de ${maxLength} caractères au plus attendu`,
      )
      return ''
    },

    date(key: string): string {
      const value = raw[key]
      if (isIsoDate(value)) return value
      fail(key, 'date invalide')
      return ''
    },

    nullableDate(key: string): string | null {
      const value = raw[key]
      if (value === null) return null
      if (isIsoDate(value)) return value
      fail(key, 'date invalide (date ou null attendu)')
      return null
    },

    boolean(key: string): boolean {
      const value = raw[key]
      if (typeof value === 'boolean') return value
      fail(key, 'booléen attendu')
      return false
    },

    oneOf<T extends string>(key: string, list: readonly T[]): T {
      const value = raw[key]
      if (isOneOf(list, value)) return value
      fail(key, `valeur inconnue (attendu : ${list.join(', ')})`)
      return list[0]!
    },

    nullableOneOf<T extends string>(key: string, list: readonly T[]): T | null {
      const value = raw[key]
      if (value === null) return null
      if (isOneOf(list, value)) return value
      fail(key, `valeur inconnue (attendu : ${list.join(', ')} ou null)`)
      return null
    },

    dimension(key: string): number {
      const value = raw[key]
      if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_IMAGE_DIMENSION) {
        return value
      }
      fail(key, 'entier strictement positif attendu')
      return 1
    },

    size(key: string): number {
      const value = raw[key]
      if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value
      fail(key, 'entier positif attendu')
      return 0
    },

    hash(key: string): string | null {
      const value = raw[key]
      if (value === null) return null
      if (typeof value === 'string' && HASH_PATTERN.test(value)) return value
      fail(key, 'empreinte SHA-256 (64 caractères hexadécimaux) ou null attendue')
      return null
    },

    filePath(key: string): string {
      const value = raw[key]
      if (typeof value === 'string' && isSafeArchivePath(value) && !value.endsWith('/')) return value
      fail(key, 'chemin de fichier invalide')
      return ''
    },

    content(key: string): CardContent {
      const value = raw[key]
      if (value === null) return null
      if (isRecord(value)) return value
      fail(key, 'contenu attendu sous forme d’objet (ou null)')
      return null
    },
  }
}

// ---------------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------------

function parseJson(bytes: Uint8Array<ArrayBuffer>, label: string, code: RestoreErrorCode): unknown {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new RestoreError(code, `${label} n’est pas un texte UTF-8 valide.`)
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new RestoreError(code, `${label} n’est pas un fichier JSON valide.`)
  }
}

// ---------------------------------------------------------------------------
// Manifeste
// ---------------------------------------------------------------------------

function parseManifest(raw: unknown): BackupManifest {
  const invalid = (detail: string): RestoreError =>
    new RestoreError('INVALID_MANIFEST', `Le manifeste de l’archive est invalide : ${detail}.`)

  if (!isRecord(raw)) throw invalid('objet attendu')
  if (raw.app !== BACKUP_APP_NAME) {
    throw new RestoreError('NOT_A_NODUS_BACKUP', 'Cette archive n’a pas été créée par NODUS.')
  }

  const { formatVersion } = raw
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1) {
    throw invalid('version du format absente ou invalide')
  }
  if (formatVersion > BACKUP_FORMAT_VERSION) {
    throw new RestoreError(
      'UNSUPPORTED_VERSION',
      `Cette sauvegarde a été créée par une version plus récente de NODUS (format ${formatVersion}) : ` +
        `cette version lit jusqu’au format ${BACKUP_FORMAT_VERSION}. Mettez NODUS à jour pour la restaurer.`,
    )
  }
  // Les versions du format antérieures à BACKUP_FORMAT_VERSION seront migrées ici lorsqu'elles existeront
  // (aujourd'hui, seule la version 1 existe).

  const appVersion = raw.appVersion === undefined ? null : raw.appVersion
  if (appVersion !== null && typeof appVersion !== 'string') throw invalid('version de l’application invalide')
  if (!isIsoDate(raw.createdAt)) throw invalid('date de création invalide')

  const rawCounts = raw.counts
  if (!isRecord(rawCounts)) throw invalid('comptes absents')
  const count = (key: string): number => {
    const value = rawCounts[key]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
      throw invalid(`compte « ${key} » invalide`)
    }
    return value
  }
  const counts = {
    workspaces: count('workspaces'),
    cards: count('cards'),
    relations: count('relations'),
    images: count('images'),
  }

  const rawFiles = raw.files
  if (!isRecord(rawFiles)) throw invalid('liste des fichiers absente')
  const { data, imagesDir } = rawFiles
  if (typeof data !== 'string' || !isSafeArchivePath(data) || data.endsWith('/')) {
    throw invalid('chemin du fichier de données invalide')
  }
  if (typeof imagesDir !== 'string' || !isSafeArchivePath(imagesDir) || !imagesDir.endsWith('/')) {
    throw invalid('chemin du dossier d’images invalide')
  }

  // Anomalies déjà connues de l'export : simple information, jamais bloquante.
  const warnings: BackupWarning[] = []
  if (Array.isArray(raw.warnings)) {
    for (const item of raw.warnings.slice(0, MAX_MANIFEST_WARNINGS)) {
      if (!isRecord(item) || typeof item.code !== 'string' || typeof item.message !== 'string') continue
      const warning: BackupWarning = { code: item.code as BackupWarning['code'], message: item.message }
      if (typeof item.cardId === 'string') warning.cardId = item.cardId
      if (typeof item.relationId === 'string') warning.relationId = item.relationId
      if (typeof item.imageId === 'string') warning.imageId = item.imageId
      warnings.push(warning)
    }
  }

  return {
    app: BACKUP_APP_NAME,
    formatVersion,
    appVersion,
    createdAt: raw.createdAt,
    counts,
    files: { data, imagesDir },
    warnings,
  }
}

// ---------------------------------------------------------------------------
// data.json : forme des enregistrements
// ---------------------------------------------------------------------------

interface ParsedData {
  workspaces: WorkspaceRecord[]
  cards: CardRecord[]
  relations: CardRelationRecord[]
  images: BackupImageEntry[]
}

function parseWorkspace(raw: unknown, index: number, issues: IssueCollector): WorkspaceRecord | null {
  const label = `Espace n° ${index + 1}`
  if (!isRecord(raw)) {
    issues.add({ message: `${label} : objet attendu.` })
    return null
  }
  const reader = recordReader(raw, label, typeof raw.id === 'string' ? { workspaceId: raw.id } : {}, issues)
  const record: WorkspaceRecord = {
    id: reader.id('id'),
    name: reader.text('name', LIMITS.name, true),
    description: reader.text('description', LIMITS.description, false),
    color: reader.oneOf<AccentColor>('color', ACCENT_COLORS),
    createdAt: reader.date('createdAt'),
    updatedAt: reader.date('updatedAt'),
  }
  return reader.isValid() ? record : null
}

function parseCard(raw: unknown, index: number, issues: IssueCollector): CardRecord | null {
  const label = `Carte n° ${index + 1}`
  if (!isRecord(raw)) {
    issues.add({ message: `${label} : objet attendu.` })
    return null
  }
  const reader = recordReader(raw, label, typeof raw.id === 'string' ? { cardId: raw.id } : {}, issues)
  const record: CardRecord = {
    id: reader.id('id'),
    workspaceId: reader.id('workspaceId'),
    parentId: reader.nullableId('parentId'),
    title: reader.text('title', LIMITS.title, true),
    description: reader.text('description', LIMITS.description, false),
    content: reader.content('content'),
    type: reader.oneOf<CardType>('type', CARD_TYPES),
    color: reader.nullableOneOf<AccentColor>('color', ACCENT_COLORS),
    cover: reader.nullableId('cover'),
    isFavorite: reader.boolean('isFavorite'),
    createdAt: reader.date('createdAt'),
    updatedAt: reader.date('updatedAt'),
    lastViewedAt: reader.nullableDate('lastViewedAt'),
  }
  return reader.isValid() ? record : null
}

function parseRelation(raw: unknown, index: number, issues: IssueCollector): CardRelationRecord | null {
  const label = `Relation n° ${index + 1}`
  if (!isRecord(raw)) {
    issues.add({ message: `${label} : objet attendu.` })
    return null
  }
  const reader = recordReader(raw, label, typeof raw.id === 'string' ? { relationId: raw.id } : {}, issues)
  const record: CardRelationRecord = {
    id: reader.id('id'),
    sourceCardId: reader.id('sourceCardId'),
    targetCardId: reader.id('targetCardId'),
    label: reader.text('label', LIMITS.label, false),
    createdAt: reader.date('createdAt'),
  }
  return reader.isValid() ? record : null
}

function parseImageEntry(
  raw: unknown,
  index: number,
  imagesDir: string,
  issues: IssueCollector,
): BackupImageEntry | null {
  const label = `Image n° ${index + 1}`
  if (!isRecord(raw)) {
    issues.add({ message: `${label} : objet attendu.` })
    return null
  }
  const reader = recordReader(raw, label, typeof raw.id === 'string' ? { imageId: raw.id } : {}, issues)
  const file = reader.filePath('file')
  const entry: BackupImageEntry = {
    id: reader.id('id'),
    file,
    mimeType: reader.oneOf<(typeof ACCEPTED_IMAGE_MIME_TYPES)[number]>('mimeType', ACCEPTED_IMAGE_MIME_TYPES),
    size: reader.size('size'),
    width: reader.dimension('width'),
    height: reader.dimension('height'),
    hash: reader.hash('hash'),
    createdAt: reader.date('createdAt'),
  }
  if (file !== '' && !file.startsWith(imagesDir)) {
    issues.add({ imageId: entry.id, message: `${label} : le fichier « ${file} » n’est pas dans le dossier d’images de l’archive.` })
    return null
  }
  if (entry.size > RESTORE_LIMITS.maxImageBytes) {
    issues.add({ imageId: entry.id, message: `${label} : l’image dépasse la taille maximale acceptée.` })
    return null
  }
  return reader.isValid() ? entry : null
}

function parseTable<T extends { id: string }>(
  raw: unknown,
  name: string,
  parseItem: (item: unknown, index: number, issues: IssueCollector) => T | null,
  issues: IssueCollector,
): T[] {
  if (!Array.isArray(raw)) {
    issues.add({ message: `data.json : la liste « ${name} » est absente ou invalide.` })
    return []
  }
  const seen = new Set<string>()
  const records: T[] = []
  raw.forEach((item, index) => {
    const record = parseItem(item, index, issues)
    if (!record) return
    if (seen.has(record.id)) {
      issues.add({ message: `data.json : identifiant en double dans « ${name} » (${record.id}).` })
      return
    }
    seen.add(record.id)
    records.push(record)
  })
  return records
}

function parseData(raw: unknown, manifest: BackupManifest): ParsedData {
  if (!isRecord(raw)) {
    throw new RestoreError('INVALID_DATA', 'Le fichier de données de l’archive est invalide : objet attendu.')
  }

  // Un compte différent du manifeste révèle une archive tronquée ou modifiée à la main.
  const lengths = {
    workspaces: Array.isArray(raw.workspaces) ? raw.workspaces.length : -1,
    cards: Array.isArray(raw.cards) ? raw.cards.length : -1,
    relations: Array.isArray(raw.relations) ? raw.relations.length : -1,
    images: Array.isArray(raw.images) ? raw.images.length : -1,
  }
  const names = { workspaces: 'espaces', cards: 'cartes', relations: 'relations', images: 'images' } as const
  for (const key of ['workspaces', 'cards', 'relations', 'images'] as const) {
    if (lengths[key] >= 0 && lengths[key] !== manifest.counts[key]) {
      throw new RestoreError(
        'INCOMPLETE_ARCHIVE',
        `L’archive est incomplète ou a été modifiée : le manifeste annonce ${manifest.counts[key]} ${names[key]}, ` +
          `les données en contiennent ${lengths[key]}.`,
      )
    }
  }

  const issues = new IssueCollector()
  const parsed: ParsedData = {
    workspaces: parseTable(raw.workspaces, 'workspaces', parseWorkspace, issues),
    cards: parseTable(raw.cards, 'cards', parseCard, issues),
    relations: parseTable(raw.relations, 'relations', parseRelation, issues),
    images: parseTable(
      raw.images,
      'images',
      (item, index, collector) => parseImageEntry(item, index, manifest.files.imagesDir, collector),
      issues,
    ),
  }

  // Contraintes d'unicité de la base : empreinte d'image, fichier d'image, paire de cartes reliées.
  const hashes = new Set<string>()
  const files = new Set<string>([BACKUP_FILES.manifest, manifest.files.data])
  for (const image of parsed.images) {
    if (image.hash !== null) {
      const key = image.hash.toLowerCase()
      if (hashes.has(key)) {
        issues.add({ imageId: image.id, message: `Deux images partagent la même empreinte (${image.id}).` })
      }
      hashes.add(key)
    }
    if (files.has(image.file)) {
      issues.add({ imageId: image.id, message: `Le fichier « ${image.file} » est utilisé par plusieurs entrées.` })
    }
    files.add(image.file)
  }

  issues.throwIfAny('INVALID_DATA', 'Les données de l’archive sont invalides :')
  return parsed
}

// ---------------------------------------------------------------------------
// Références
// ---------------------------------------------------------------------------

/** Vrai si une chaîne du contenu est une URL `blob:` (parcours itératif : aucune profondeur ne fait déborder la pile). */
function containsTemporaryUrl(content: CardContent): boolean {
  const stack: unknown[] = [content]
  while (stack.length > 0) {
    const value = stack.pop()
    if (typeof value === 'string') {
      if (value.startsWith('blob:')) return true
    } else if (Array.isArray(value)) {
      stack.push(...value)
    } else if (typeof value === 'object' && value !== null) {
      stack.push(...Object.values(value))
    }
  }
  return false
}

interface ReferenceCheck {
  warnings: RestoreWarning[]
}

function checkReferences(data: ParsedData, allowMissingImages: boolean): ReferenceCheck {
  const broken = new IssueCollector()
  const missingImages = new IssueCollector()
  const warnings: RestoreWarning[] = []

  const workspaceIds = new Set(data.workspaces.map((workspace) => workspace.id))
  const cardsById = new Map(data.cards.map((card) => [card.id, card] as const))
  const declaredImages = new Set(data.images.map((image) => image.id))
  const referencedImages = new Set<string>()

  for (const card of data.cards) {
    const name = `« ${card.title} »`
    if (!workspaceIds.has(card.workspaceId)) {
      broken.add({ cardId: card.id, workspaceId: card.workspaceId, message: `L’espace de la carte ${name} est absent de l’archive.` })
    }

    if (card.parentId !== null) {
      const parent = cardsById.get(card.parentId)
      if (card.parentId === card.id) {
        broken.add({ cardId: card.id, message: `La carte ${name} est sa propre parente.` })
      } else if (!parent) {
        broken.add({ cardId: card.id, message: `La carte parente de ${name} est absente de l’archive.` })
      } else if (parent.workspaceId !== card.workspaceId) {
        broken.add({ cardId: card.id, message: `La carte ${name} et sa carte parente sont dans des espaces différents.` })
      }
    }

    let imageIds: string[] = []
    try {
      imageIds = getCardImageIds(card)
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      broken.add({ cardId: card.id, message: `Le contenu de la carte ${name} est imbriqué trop profondément.` })
    }
    for (const imageId of imageIds) {
      referencedImages.add(imageId)
      if (declaredImages.has(imageId)) continue
      if (allowMissingImages) {
        warnings.push({
          code: 'MISSING_IMAGE_KEPT',
          message: `Une image de la carte ${name} est absente de l’archive : la référence est conservée.`,
          cardId: card.id,
          imageId,
        })
      } else {
        missingImages.add({ cardId: card.id, imageId, message: `Une image de la carte ${name} est absente de l’archive.` })
      }
    }

    if (containsTemporaryUrl(card.content)) {
      warnings.push({
        code: 'TEMPORARY_URL_IN_CONTENT',
        message: `Le contenu de la carte ${name} contient une URL temporaire (blob:), conservée telle quelle.`,
        cardId: card.id,
      })
    }
  }

  // Cycles de la hiérarchie : parcours avec marquage, chaque carte n'est visitée qu'une fois.
  const state = new Map<string, 1 | 2>()
  for (const start of data.cards) {
    if (state.has(start.id)) continue
    const path: string[] = []
    let cursor: CardRecord | undefined = start
    while (cursor && !state.has(cursor.id) && cursor.parentId !== cursor.id) {
      state.set(cursor.id, 1)
      path.push(cursor.id)
      cursor = cursor.parentId === null ? undefined : cardsById.get(cursor.parentId)
    }
    if (cursor && state.get(cursor.id) === 1) {
      broken.add({ cardId: cursor.id, message: `Cycle dans la hiérarchie des cartes (autour de « ${cursor.title} »).` })
    }
    for (const id of path) state.set(id, 2)
  }

  const seenPairs = new Set<string>()
  for (const relation of data.relations) {
    const { sourceCardId, targetCardId } = relation
    if (sourceCardId === targetCardId) {
      broken.add({ relationId: relation.id, message: 'Une relation relie une carte à elle-même.' })
    }
    for (const [role, cardId] of [['source', sourceCardId], ['cible', targetCardId]] as const) {
      if (!cardsById.has(cardId)) {
        broken.add({ relationId: relation.id, cardId, message: `La carte ${role} d’une relation est absente de l’archive.` })
      }
    }
    const pair = [sourceCardId, targetCardId].sort().join('|')
    if (seenPairs.has(pair)) {
      broken.add({ relationId: relation.id, message: 'Deux cartes sont reliées plusieurs fois (doublon de relation).' })
    }
    seenPairs.add(pair)
  }

  for (const image of data.images) {
    if (!referencedImages.has(image.id)) {
      warnings.push({
        code: 'UNREFERENCED_IMAGE',
        message: 'Une image de l’archive n’est utilisée par aucune carte : elle sera conservée, puis nettoyée avec les images abandonnées.',
        imageId: image.id,
      })
    }
  }

  broken.throwIfAny('INCONSISTENT_REFERENCES', 'Les références de l’archive sont incohérentes :')
  missingImages.throwIfAny('INCOMPLETE_ARCHIVE', 'L’archive est incomplète :')
  return { warnings }
}

// ---------------------------------------------------------------------------
// Fichiers image
// ---------------------------------------------------------------------------

async function readImages(
  zip: ZipReader,
  entries: BackupImageEntry[],
  onProgress: RestoreOptions['onProgress'],
): Promise<ImageRecord[]> {
  const issues = new IssueCollector()
  let corrupted = false
  const records: ImageRecord[] = []

  for (const [index, entry] of entries.entries()) {
    onProgress?.({ step: 'images', done: index, total: entries.length })
    const zipEntry = zip.find(entry.file)
    if (!zipEntry || zipEntry.isDirectory) {
      issues.add({ imageId: entry.id, message: `Le fichier d’une image est absent de l’archive (« ${entry.file} »).` })
      continue
    }
    try {
      const { blob, head } = await zip.readBlob(zipEntry, entry.mimeType, RESTORE_LIMITS.maxImageBytes)
      const detected = detectImageType(head)
      if (detected === null || detected !== entry.mimeType) {
        issues.add({ imageId: entry.id, message: `Le fichier « ${entry.file} » n’est pas une image ${entry.mimeType} valide.` })
        corrupted = true
        continue
      }
      if (blob.size !== entry.size) {
        issues.add({ imageId: entry.id, message: `La taille du fichier « ${entry.file} » ne correspond pas aux données.` })
        corrupted = true
        continue
      }
      records.push({
        id: entry.id,
        blob,
        mimeType: entry.mimeType,
        size: blob.size,
        width: entry.width,
        height: entry.height,
        hash: entry.hash,
        createdAt: entry.createdAt,
      })
    } catch (error) {
      // Un fichier endommagé est relevé avec les autres ; toute autre erreur interrompt la lecture.
      if (error instanceof RestoreError && error.code === 'CORRUPT_ARCHIVE') {
        issues.add({ imageId: entry.id, message: error.message })
        corrupted = true
      } else {
        throw error
      }
    }
  }
  onProgress?.({ step: 'images', done: entries.length, total: entries.length })

  issues.throwIfAny(corrupted ? 'CORRUPT_ARCHIVE' : 'INCOMPLETE_ARCHIVE', 'Les images de l’archive sont inutilisables :')
  return records
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

export interface ReadBackup {
  manifest: BackupManifest
  payload: RestorePayload
  warnings: RestoreWarning[]
  archiveWarnings: BackupWarning[]
}

/**
 * Lit et valide entièrement une archive NODUS. Ne touche pas à la base de données.
 * Lève une `RestoreError` à la première phase qui échoue ; sinon retourne les données prêtes à écrire.
 */
export async function readBackupArchive(file: Blob, options: RestoreOptions = {}): Promise<ReadBackup> {
  const { allowMissingImages = false, onProgress } = options

  onProgress?.({ step: 'archive', done: 0, total: 1 })
  const zip = await ZipReader.open(file)

  const manifestEntry = zip.find(BACKUP_FILES.manifest)
  if (!manifestEntry) {
    throw new RestoreError('NOT_A_NODUS_BACKUP', `« ${BACKUP_FILES.manifest} » est introuvable : ce n’est pas une sauvegarde NODUS.`)
  }
  const manifest = parseManifest(
    parseJson(await zip.readBytes(manifestEntry, RESTORE_LIMITS.maxManifestBytes), 'Le manifeste', 'INVALID_MANIFEST'),
  )

  const dataEntry = zip.find(manifest.files.data)
  if (!dataEntry || dataEntry.isDirectory) {
    throw new RestoreError('INCOMPLETE_ARCHIVE', `L’archive est incomplète : « ${manifest.files.data} » est absent.`)
  }
  const rawData = parseJson(await zip.readBytes(dataEntry, RESTORE_LIMITS.maxDataBytes), 'Le fichier de données', 'INVALID_DATA')
  onProgress?.({ step: 'archive', done: 1, total: 1 })

  onProgress?.({ step: 'validation', done: 0, total: 1 })
  const data = parseData(rawData, manifest)
  const { warnings } = checkReferences(data, allowMissingImages)
  onProgress?.({ step: 'validation', done: 1, total: 1 })

  const images = await readImages(zip, data.images, onProgress)

  // Fichiers de l'archive que ce lecteur n'utilise pas : ignorés, simplement signalés.
  const used = new Set<string>([BACKUP_FILES.manifest, manifest.files.data, ...data.images.map((image) => image.file)])
  let ignored = 0
  for (const entry of zip.entries) {
    if (entry.isDirectory || used.has(entry.name) || ignored >= MAX_REPORTED_WARNINGS) continue
    ignored += 1
    warnings.push(
      entry.name.startsWith(manifest.files.imagesDir)
        ? { code: 'IMAGE_FILE_UNUSED', message: `Le fichier « ${entry.name} » n’est décrit par aucune image : ignoré.` }
        : { code: 'UNEXPECTED_ENTRY', message: `Le fichier « ${entry.name} » est inconnu de cette version : ignoré.` },
    )
  }

  return {
    manifest,
    payload: { workspaces: data.workspaces, cards: data.cards, relations: data.relations, images },
    warnings,
    archiveWarnings: manifest.warnings,
  }
}
