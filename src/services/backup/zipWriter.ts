import { BackupError } from './backupFormat'

/*
 * Écriture minimale d'archives ZIP (spécification PKWARE, sans ZIP64, sans chiffrement).
 * Les images, déjà compressées (PNG, JPEG, WebP), sont stockées telles quelles ; les fichiers texte
 * sont compressés en « deflate » quand le navigateur sait le faire (CompressionStream).
 */

const MAX_UINT32 = 0xffffffff
const MAX_ENTRIES = 0xffff

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export interface PreparedZipEntry {
  name: string
  /** 0 = stocké, 8 = deflate. */
  method: 0 | 8
  crc: number
  size: number
  compressedSize: number
  /** Octets à écrire après l'en-tête local. */
  body: Blob
}

export interface PrepareOptions {
  /** Tente une compression deflate (ignorée si indisponible ou si elle n'allège pas). */
  compress?: boolean
}

async function deflateRaw(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

/**
 * Lit les données et calcule leur somme de contrôle, sans rien écrire : une lecture qui échoue
 * n'affecte donc pas l'archive en cours. Une entrée stockée garde le Blob d'origine (pas de copie).
 */
export async function prepareZipEntry(
  name: string,
  data: Blob | Uint8Array<ArrayBuffer>,
  options: PrepareOptions = {},
): Promise<PreparedZipEntry> {
  const blob = data instanceof Blob ? data : new Blob([data])
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const crc = crc32(bytes)

  if (options.compress) {
    const deflated = await deflateRaw(bytes)
    if (deflated && deflated.length < bytes.length) {
      return {
        name,
        method: 8,
        crc,
        size: bytes.length,
        compressedSize: deflated.length,
        body: new Blob([deflated]),
      }
    }
  }
  return { name, method: 0, crc, size: bytes.length, compressedSize: bytes.length, body: blob }
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107)
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  }
}

/** Assemble les entrées dans l'ordre où elles sont ajoutées. Les parties volumineuses restent des Blobs. */
export class ZipWriter {
  private readonly parts: BlobPart[] = []
  private readonly central: Uint8Array<ArrayBuffer>[] = []
  private offset = 0
  private readonly stamp: { time: number; date: number }

  constructor(modified: Date) {
    this.stamp = dosDateTime(modified)
  }

  get entryCount(): number {
    return this.central.length
  }

  add(entry: PreparedZipEntry): void {
    if (this.central.length >= MAX_ENTRIES) {
      throw new BackupError('ARCHIVE_TOO_LARGE', 'L’archive contient trop de fichiers.')
    }
    const name = new TextEncoder().encode(entry.name)
    const localOffset = this.offset
    const nextOffset = localOffset + 30 + name.length + entry.compressedSize
    if (nextOffset > MAX_UINT32) {
      throw new BackupError('ARCHIVE_TOO_LARGE', 'L’archive dépasse 4 Go : sauvegarde impossible.')
    }

    const local = new Uint8Array(30 + name.length)
    const localView = new DataView(local.buffer)
    localView.setUint32(0, 0x04034b50, true)
    localView.setUint16(4, 20, true) // version nécessaire
    localView.setUint16(6, 0x0800, true) // noms en UTF-8
    localView.setUint16(8, entry.method, true)
    localView.setUint16(10, this.stamp.time, true)
    localView.setUint16(12, this.stamp.date, true)
    localView.setUint32(14, entry.crc, true)
    localView.setUint32(18, entry.compressedSize, true)
    localView.setUint32(22, entry.size, true)
    localView.setUint16(26, name.length, true)
    localView.setUint16(28, 0, true) // pas de champ « extra »
    local.set(name, 30)

    const header = new Uint8Array(46 + name.length)
    const view = new DataView(header.buffer)
    view.setUint32(0, 0x02014b50, true)
    view.setUint16(4, 20, true) // version de création
    view.setUint16(6, 20, true) // version nécessaire
    view.setUint16(8, 0x0800, true)
    view.setUint16(10, entry.method, true)
    view.setUint16(12, this.stamp.time, true)
    view.setUint16(14, this.stamp.date, true)
    view.setUint32(16, entry.crc, true)
    view.setUint32(20, entry.compressedSize, true)
    view.setUint32(24, entry.size, true)
    view.setUint16(28, name.length, true)
    view.setUint32(42, localOffset, true)
    header.set(name, 46)

    this.parts.push(local, entry.body)
    this.central.push(header)
    this.offset = nextOffset
  }

  finish(): Blob {
    const directorySize = this.central.reduce((total, header) => total + header.length, 0)
    if (this.offset + directorySize + 22 > MAX_UINT32) {
      throw new BackupError('ARCHIVE_TOO_LARGE', 'L’archive dépasse 4 Go : sauvegarde impossible.')
    }

    const end = new Uint8Array(22)
    const view = new DataView(end.buffer)
    view.setUint32(0, 0x06054b50, true)
    view.setUint16(8, this.central.length, true)
    view.setUint16(10, this.central.length, true)
    view.setUint32(12, directorySize, true)
    view.setUint32(16, this.offset, true)

    return new Blob([...this.parts, ...this.central, end], { type: 'application/zip' })
  }
}
