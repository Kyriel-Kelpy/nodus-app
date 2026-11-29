import { getWorkspace, getWorkspaceDeletionImpact, listWorkspaces } from '../services/database'
import type { WorkspaceDeletionImpact } from '../services/database'
import type { WorkspaceRecord } from '../types/models'
import { useLiveData } from './useLiveData'

export function useWorkspaces() {
  return useLiveData<WorkspaceRecord[]>(listWorkspaces, [])
}

export function useWorkspace(workspaceId: string | undefined) {
  return useLiveData<WorkspaceRecord | undefined>(
    () => (workspaceId ? getWorkspace(workspaceId) : Promise.resolve(undefined)),
    [workspaceId],
  )
}

/** Ce que la suppression d'un espace détruirait (cartes, relations), tenu à jour pendant l'affichage. */
export function useWorkspaceDeletionImpact(workspaceId: string | undefined) {
  return useLiveData<WorkspaceDeletionImpact | undefined>(
    () => (workspaceId ? getWorkspaceDeletionImpact(workspaceId) : Promise.resolve(undefined)),
    [workspaceId],
  )
}
