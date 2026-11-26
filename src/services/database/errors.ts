export type DataErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'SELF_PARENT'
  | 'HIERARCHY_CYCLE'
  | 'WORKSPACE_MISMATCH'
  | 'SELF_RELATION'
  | 'DUPLICATE_RELATION'
  | 'WORKSPACE_NOT_EMPTY'

export class DataError extends Error {
  readonly code: DataErrorCode

  constructor(code: DataErrorCode, message: string) {
    super(message)
    this.name = 'DataError'
    this.code = code
  }
}

export function isDataError(error: unknown): error is DataError {
  return error instanceof DataError
}

export function notFound(entity: string, id: string): DataError {
  return new DataError('NOT_FOUND', `${entity} introuvable : ${id}`)
}