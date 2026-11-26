import { getWorkspace, listWorkspaces } from '../services/database'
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