import * as backup from '../backup'
import * as cards from './cardService'
import { db } from './db'
import * as images from './imageService'
import { checkIntegrity } from './integrity'
import * as relations from './relationService'
import * as workspaces from './workspaceService'

const nodus = {
  db,
  workspaces,
  cards,
  relations,
  images,
  /** Export / restauration de sauvegarde (en attendant l'interface) : `await nodus.backup.restoreBackup(file)`. */
  backup,
  checkIntegrity,
  /** Supprime TOUTE la base locale puis recharge la page. */
  async resetDatabase(): Promise<void> {
    await db.delete()
    window.location.reload()
  },
}

Object.assign(window, { nodus })
console.info('[NODUS] Outils de développement disponibles : window.nodus')