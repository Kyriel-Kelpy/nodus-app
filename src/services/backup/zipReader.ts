import { RESTORE_LIMITS, RestoreError } from './restoreFormat'
import { crc32 } from './zipWriter'

/*
 * Lecture minimale et défensive d'archives ZIP, symétrique de zipWriter.ts : méthodes « stocké » (0)
 * et « deflate » (8), sans ZIP64, sans chiffrement, sans archive en plusieurs volumes.
 *
 * Tout ce qui vient de l'archive est considéré comme non fiable : les tailles déclarées sont
 * bornées, les chemins contrôlés, les positions vérifiées, chaque fichier lu est confronté à sa
 * taille et à sa somme de contrôle CRC-32. Rien n'est écrit sur un disque : les chemins ne servent
 * que de clés de recherche, mais les chemins dangereux sont tout de même refusés.
 */

const SIGNATURE_LOCAL = 0x04034b50
const SIGNATURE_CENTRAL = 0x02014b50
const SIGNATURE_END = 0x06054b50
const SIGNATURE_ZIP64_LOCATOR = 0x07064b50
const END_RECORD_SIZE = 22
const MAX_COMMENT_SIZE = 0xffff
const MAX_UINT32 = 0xffffffff

const FLAG_ENCRYPTED = 0x0001
const FLAG_STRONG_ENCRYPTION = 0x0040

export interface ZipEntry {
  name: string
  /** 0 = stocké, 8 = deflate. */
  method: 0 | 8
  crc: number
  /** Taille décompressée déclarée. */
  size: number
  compressedSize: number
  localOffset: number
  isDirectory: boolean
}

function corrupt(detail: string): RestoreError {
  return new RestoreError(
    'CORRUPT_ARCHIVE',
    `L’archive est endommagée ou incomplète (${detail}).`,
  )
}

function unsupported(detail: string): RestoreError {
  return new RestoreError('UNSUPPORTED_ARCHIVE', `Cette archive utilise une fonction non prise en charge : ${detail}.`)
}

function shortName(name: string): string {
  return name.length > 60 ? `${name.slice(0, 57)}…` : name
}

async function readRange(blob: Blob, start: number, end: number): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await blob.slice(start, end).arrayBuffer())
  } catch {
    throw new RestoreError(
      'CORRUPT_ARCHIVE',
      'Le fichier n’a pas pu être lu (il a peut-être été déplacé ou modifié pendant la lecture).',
    )
  }
}

/** Vrai si le chemin ne contient ni caractère de contrôle ni antislash. */
function hasOnlyPlainCharacters(path: string): boolean {
  for (let index = 0; index < path.length; index += 1) {
    const code = path.charCodeAt(index)
    if (code < 0x20 || code === 0x7f || code === 0x5c) return false
  }
  return true
}

/**
 * Chemin relatif sûr : pas vide, pas absolu, pas de lettre de lecteur, pas de segment vide, « . » ou
 * « .. », ni antislash ni caractère de contrôle. Un « / » final (dossier) est toléré.
 */
export function isSafeArchivePath(path: string): boolean {
  if (path.length === 0 || path.length > RESTORE_LIMITS.maxPathLength) return false
  if (!hasOnlyPlainCharacters(path)) return false
  if (path.startsWith('/') || /^[A-Za-z]:/.test(path)) return false
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path
  if (trimmed.length === 0) return false
  return trimmed.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

async function inflate(compressed: Blob, expectedSize: number, name: string): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream === 'undefined') {
    throw new RestoreError(
      'UNSUPPORTED_ENVIRONMENT',
      'Ce navigateur ne sait pas décompresser cette archive. Utilisez un navigateur récent.',
    )
  }

  const chunks: Uint8Array<ArrayBuffer>[] = []
  let total = 0
  try {
    const reader = compressed
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'))
      .getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > expectedSize) {
        // Taille déclarée dépassée : archive piégée ou incohérente. On arrête sans tout décompresser.
        await reader.cancel().catch(() => undefined)
        throw corrupt(`« ${shortName(name)} » dépasse sa taille déclarée`)
      }
      chunks.push(value)
    }
  } catch (error) {
    if (error instanceof RestoreError) throw error
    throw corrupt(`« ${shortName(name)} » ne peut pas être décompressé`)
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

interface EndRecord {
  entryCount: number
  directorySize: number
  directoryOffset: number
}

async function readEndRecord(blob: Blob): Promise<EndRecord> {
  if (blob.size < END_RECORD_SIZE) {
    throw new RestoreError('NOT_A_ZIP', 'Ce fichier n’est pas une archive ZIP.')
  }

  const head = await readRange(blob, 0, 4)
  const isZip =
    head[0] === 0x50 && head[1] === 0x4b && ((head[2] === 0x03 && head[3] === 0x04) || (head[2] === 0x05 && head[3] === 0x06))
  if (!isZip) {
    throw new RestoreError('NOT_A_ZIP', 'Ce fichier n’est pas une archive ZIP.')
  }

  const tailStart = Math.max(0, blob.size - (END_RECORD_SIZE + MAX_COMMENT_SIZE))
  const tail = await readRange(blob, tailStart, blob.size)
  const view = new DataView(tail.buffer)

  for (let index = tail.length - END_RECORD_SIZE; index >= 0; index -= 1) {
    if (view.getUint32(index, true) !== SIGNATURE_END) continue
    // Le commentaire final doit occuper exactement la fin du fichier : écarte une fausse signature.
    if (index + END_RECORD_SIZE + view.getUint16(index + 20, true) !== tail.length) continue

    if (index >= 20 && view.getUint32(index - 20, true) === SIGNATURE_ZIP64_LOCATOR) {
      throw unsupported('ZIP64 (archive de plus de 4 Go ou de plus de 65 535 fichiers)')
    }
    const disk = view.getUint16(index + 4, true)
    const directoryDisk = view.getUint16(index + 6, true)
    const entriesOnDisk = view.getUint16(index + 8, true)
    const entryCount = view.getUint16(index + 10, true)
    const directorySize = view.getUint32(index + 12, true)
    const directoryOffset = view.getUint32(index + 16, true)

    if (disk !== 0 || directoryDisk !== 0 || entriesOnDisk !== entryCount) {
      throw unsupported('archive en plusieurs volumes')
    }
    if (directorySize === MAX_UINT32 || directoryOffset === MAX_UINT32) {
      throw unsupported('ZIP64')
    }
    if (directoryOffset + directorySize > tailStart + index) {
      throw corrupt('répertoire central hors du fichier')
    }
    return { entryCount, directorySize, directoryOffset }
  }
  throw corrupt('fin d’archive introuvable, le fichier est probablement tronqué')
}

function parseDirectory(directory: Uint8Array<ArrayBuffer>, entryCount: number, directoryOffset: number): ZipEntry[] {
  if (entryCount > RESTORE_LIMITS.maxEntries) {
    throw new RestoreError('UNSAFE_ARCHIVE', 'L’archive contient trop de fichiers.')
  }

  const view = new DataView(directory.buffer)
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const entries: ZipEntry[] = []
  const seen = new Set<string>()
  let totalSize = 0
  let position = 0

  for (let n = 0; n < entryCount; n += 1) {
    if (position + 46 > directory.length || view.getUint32(position, true) !== SIGNATURE_CENTRAL) {
      throw corrupt('répertoire central illisible')
    }
    const flags = view.getUint16(position + 8, true)
    const method = view.getUint16(position + 10, true)
    const crc = view.getUint32(position + 16, true)
    const compressedSize = view.getUint32(position + 20, true)
    const size = view.getUint32(position + 24, true)
    const nameLength = view.getUint16(position + 28, true)
    const extraLength = view.getUint16(position + 30, true)
    const commentLength = view.getUint16(position + 32, true)
    const localOffset = view.getUint32(position + 42, true)

    const next = position + 46 + nameLength + extraLength + commentLength
    if (next > directory.length) throw corrupt('répertoire central tronqué')

    let name: string
    try {
      name = decoder.decode(directory.subarray(position + 46, position + 46 + nameLength))
    } catch {
      throw corrupt('nom de fichier illisible')
    }
    position = next

    if (!isSafeArchivePath(name)) {
      throw new RestoreError('UNSAFE_ARCHIVE', `Chemin de fichier dangereux dans l’archive : « ${shortName(name)} ».`)
    }
    const key = name.toLowerCase()
    if (seen.has(key)) {
      throw new RestoreError('UNSAFE_ARCHIVE', `Fichier présent plusieurs fois dans l’archive : « ${shortName(name)} ».`)
    }
    seen.add(key)

    if ((flags & (FLAG_ENCRYPTED | FLAG_STRONG_ENCRYPTION)) !== 0) {
      throw unsupported('archive protégée par un mot de passe')
    }
    if (method !== 0 && method !== 8) {
      throw unsupported(`méthode de compression ${method} (« ${shortName(name)} »)`)
    }
    if (compressedSize === MAX_UINT32 || size === MAX_UINT32 || localOffset === MAX_UINT32) {
      throw unsupported('ZIP64')
    }
    if (method === 0 && compressedSize !== size) {
      throw corrupt(`tailles incohérentes pour « ${shortName(name)} »`)
    }

    const isDirectory = name.endsWith('/')
    if (isDirectory && (size !== 0 || compressedSize !== 0)) {
      throw corrupt(`dossier non vide : « ${shortName(name)} »`)
    }
    if (size > RESTORE_LIMITS.maxDataBytes) {
      throw new RestoreError('UNSAFE_ARCHIVE', `Fichier démesuré dans l’archive : « ${shortName(name)} ».`)
    }
    totalSize += size
    if (totalSize > RESTORE_LIMITS.maxTotalBytes) {
      throw new RestoreError('UNSAFE_ARCHIVE', 'Le contenu de l’archive, une fois décompressé, est démesuré.')
    }
    if (localOffset + 30 > directoryOffset) {
      throw corrupt(`position invalide pour « ${shortName(name)} »`)
    }

    entries.push({ name, method, crc, size, compressedSize, localOffset, isDirectory })
  }

  if (position !== directory.length) throw corrupt('données superflues dans le répertoire central')
  return entries
}

export class ZipReader {
  readonly entries: readonly ZipEntry[]
  private readonly blob: Blob
  private readonly directoryOffset: number
  private readonly byName: Map<string, ZipEntry>

  private constructor(blob: Blob, entries: ZipEntry[], directoryOffset: number) {
    this.blob = blob
    this.entries = entries
    this.directoryOffset = directoryOffset
    this.byName = new Map(entries.map((entry) => [entry.name, entry]))
  }

  /** Lit le répertoire central. Aucun fichier n'est décompressé à ce stade. */
  static async open(blob: Blob): Promise<ZipReader> {
    if (blob.size === 0) throw new RestoreError('EMPTY_FILE', 'Ce fichier est vide.')
    const end = await readEndRecord(blob)
    const directory = await readRange(blob, end.directoryOffset, end.directoryOffset + end.directorySize)
    return new ZipReader(blob, parseDirectory(directory, end.entryCount, end.directoryOffset), end.directoryOffset)
  }

  find(name: string): ZipEntry | undefined {
    return this.byName.get(name)
  }

  /** Position des données d'un fichier, après contrôle de son en-tête local. */
  private async locate(entry: ZipEntry): Promise<{ start: number; end: number }> {
    const header = await readRange(this.blob, entry.localOffset, entry.localOffset + 30)
    const view = new DataView(header.buffer)
    if (header.length < 30 || view.getUint32(0, true) !== SIGNATURE_LOCAL) {
      throw corrupt(`en-tête de « ${shortName(entry.name)} » illisible`)
    }
    if (view.getUint16(8, true) !== entry.method) {
      throw corrupt(`en-tête de « ${shortName(entry.name)} » incohérent`)
    }
    const nameLength = view.getUint16(26, true)
    const extraLength = view.getUint16(28, true)
    const nameEnd = entry.localOffset + 30 + nameLength

    const nameBytes = await readRange(this.blob, entry.localOffset + 30, nameEnd)
    let localName: string
    try {
      localName = new TextDecoder('utf-8', { fatal: true }).decode(nameBytes)
    } catch {
      throw corrupt(`en-tête de « ${shortName(entry.name)} » incohérent`)
    }
    if (localName !== entry.name) {
      throw corrupt(`en-tête de « ${shortName(entry.name)} » incohérent`)
    }

    const start = nameEnd + extraLength
    const end = start + entry.compressedSize
    if (end > this.directoryOffset) {
      throw corrupt(`données de « ${shortName(entry.name)} » hors de l’archive`)
    }
    return { start, end }
  }

  private async load(entry: ZipEntry, maxBytes: number): Promise<{ bytes: Uint8Array<ArrayBuffer>; start: number; end: number }> {
    if (entry.isDirectory) throw corrupt(`« ${shortName(entry.name)} » est un dossier`)
    if (entry.size > maxBytes) {
      throw new RestoreError('UNSAFE_ARCHIVE', `Fichier trop volumineux dans l’archive : « ${shortName(entry.name)} ».`)
    }

    const { start, end } = await this.locate(entry)
    const bytes =
      entry.method === 0
        ? await readRange(this.blob, start, end)
        : await inflate(this.blob.slice(start, end), entry.size, entry.name)

    if (bytes.length !== entry.size) {
      throw corrupt(`taille de « ${shortName(entry.name)} » incorrecte`)
    }
    if (crc32(bytes) !== entry.crc) {
      throw corrupt(`somme de contrôle incorrecte pour « ${shortName(entry.name)} »`)
    }
    return { bytes, start, end }
  }

  /** Contenu décompressé d'un fichier, vérifié (taille et CRC-32). */
  async readBytes(entry: ZipEntry, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
    return (await this.load(entry, maxBytes)).bytes
  }

  /**
   * Fichier binaire vérifié (taille et CRC-32), sous forme de Blob. Un fichier stocké reste une
   * simple tranche du fichier d'origine (aucune copie en mémoire) ; `head` donne ses premiers
   * octets pour reconnaître le format.
   */
  async readBlob(entry: ZipEntry, type: string, maxBytes: number): Promise<{ blob: Blob; head: Uint8Array<ArrayBuffer> }> {
    const { bytes, start, end } = await this.load(entry, maxBytes)
    const head = bytes.slice(0, 16)
    const blob = entry.method === 0 ? this.blob.slice(start, end, type) : new Blob([bytes], { type })
    return { blob, head }
  }
}
