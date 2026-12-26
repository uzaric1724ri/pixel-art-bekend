import type { Request, Response, NextFunction } from 'express'

export type ErrorCode =
  | 'DUPLICATE_USERNAME'
  | 'BAD_PICTURE_DATA'
  | 'LOGGED_IN'
  | 'INCORRECT_CREDENTIALS'
  | 'INVALID_DATA'
  | 'NO_SUCH_ENTITY'
  | 'NOT_YOURS'
  | 'NOT_AUTHENTICATED'
  | 'INTERNAL_ERROR'

const STATUS: Record<ErrorCode, number> = {
  DUPLICATE_USERNAME: 409,
  BAD_PICTURE_DATA: 400,
  LOGGED_IN: 400,
  INCORRECT_CREDENTIALS: 401,
  INVALID_DATA: 400,
  NO_SUCH_ENTITY: 404,
  NOT_YOURS: 403,
  NOT_AUTHENTICATED: 401,
  INTERNAL_ERROR: 500,
}

export class ApiError extends Error {
  code: ErrorCode
  extra?: unknown

  constructor(code: ErrorCode, extra?: unknown) {
    super(code)
    this.code = code
    this.extra = extra
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    res.status(STATUS[err.code]).json({
      failed: true,
      code: err.code,
      extra: err.extra,
    })
    return
  }

  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ failed: true, code: 'INVALID_DATA' })
    return
  }

  console.error(err)
  res.status(500).json({ failed: true, code: 'INTERNAL_ERROR' })
}