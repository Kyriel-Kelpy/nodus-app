import { supabase, CLOUD_BUCKET, CLOUD_MAX_BACKUPS, CLOUD_MAX_FILE_BYTES } from './supabase'
import type { BackupCounts } from '../backup/backupFormat'

export interface CloudBackup {
  id: string
  user_id: string
  storage_path: string
  file_name: string
  size_bytes: number
  counts: BackupCounts
  created_at: string
}

const FIELDS = 'id,user_id,storage_path,file_name,size_bytes,counts,created_at'

function requireClient() {
  if (!supabase) throw new Error('NODUS Cloud n’est pas configuré.')
  return supabase
}

async function currentUserId() {
  const client = requireClient()
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) throw new Error('Session expirée. Reconnectez-vous.')
  return data.user.id
}

export async function listCloudBackups(): Promise<CloudBackup[]> {
  const client = requireClient()
  const { data, error } = await client.from('cloud_backups').select(FIELDS).order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as CloudBackup[]
}

export async function uploadCloudBackup(blob: Blob, fileName: string, counts: BackupCounts): Promise<CloudBackup> {
  if (blob.size > CLOUD_MAX_FILE_BYTES) throw new Error('Cette archive dépasse la limite de 100 Mo du coffre cloud.')
  if (blob.size === 0) throw new Error('L’archive est vide.')
  const client = requireClient()
  const userId = await currentUserId()
  const existing = await listCloudBackups()
  if (existing.length >= CLOUD_MAX_BACKUPS) throw new Error('Votre coffre contient déjà 5 sauvegardes. Supprimez-en une manuellement avant d’en ajouter une nouvelle.')
  const id = crypto.randomUUID()
  const path = `${userId}/${id}.zip`
  const { error: uploadError } = await client.storage.from(CLOUD_BUCKET).upload(path, blob, {
    contentType: 'application/zip', upsert: false,
  })
  if (uploadError) throw new Error(uploadError.message)
  const { data, error } = await client.from('cloud_backups').insert({
    id, user_id: userId, storage_path: path, file_name: fileName, size_bytes: blob.size, counts,
  }).select(FIELDS).single()
  if (error) {
    // Rollback best-effort : ne laisse pas volontairement un fichier sans métadonnées.
    await client.storage.from(CLOUD_BUCKET).remove([path])
    if (error.message.includes('NODUS_CLOUD_QUOTA')) {
      throw new Error('Le coffre a atteint sa limite de cinq sauvegardes. Supprimez-en une manuellement avant de réessayer.')
    }
    throw new Error(error.message)
  }
  return data as CloudBackup
}

export async function downloadCloudBackup(record: CloudBackup): Promise<Blob> {
  const userId = await currentUserId()
  if (record.user_id !== userId || record.storage_path !== `${userId}/${record.id}.zip`) {
    throw new Error('Chemin de sauvegarde invalide ou accès refusé.')
  }
  const client = requireClient()
  const { data, error } = await client.storage.from(CLOUD_BUCKET).download(record.storage_path)
  if (error || !data) throw new Error(error?.message ?? 'Téléchargement impossible.')
  if (data.size !== record.size_bytes || data.size > CLOUD_MAX_FILE_BYTES) {
    throw new Error('L’archive téléchargée ne correspond pas à sa taille enregistrée ou dépasse la limite autorisée.')
  }
  return data
}

export async function deleteCloudBackup(record: CloudBackup): Promise<void> {
  const userId = await currentUserId()
  if (record.user_id !== userId || record.storage_path !== `${userId}/${record.id}.zip`) {
    throw new Error('Chemin de sauvegarde invalide ou accès refusé.')
  }
  const client = requireClient()
  const { error: rowError } = await client.from('cloud_backups').delete().eq('id', record.id).eq('user_id', userId)
  if (rowError) throw new Error(rowError.message)
  const { error: storageError } = await client.storage.from(CLOUD_BUCKET).remove([record.storage_path])
  if (storageError) {
    // Compensation best-effort : remet l'entrée en place si l'objet n'a pas pu être supprimé.
    await client.from('cloud_backups').insert({
      id: record.id, user_id: userId, storage_path: record.storage_path, file_name: record.file_name,
      size_bytes: record.size_bytes, counts: record.counts, created_at: record.created_at,
    })
    throw new Error(storageError.message)
  }
}
