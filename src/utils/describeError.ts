import { BackupError, RestoreError } from '../services/backup'
import { isDataError } from '../services/database/errors'

/** Message lisible pour l'utilisateur à partir d'une erreur quelconque. */
export function describeError(error: unknown): string {
  if (isDataError(error) || error instanceof BackupError || error instanceof RestoreError) {
    return error.message
  }
  if (error instanceof Error) {
    if (error.name === 'QuotaExceededError') {
      return 'L’espace de stockage de cet appareil est insuffisant.'
    }
    return `Une erreur inattendue est survenue : ${error.message}`
  }
  return 'Une erreur inattendue est survenue.'
}