import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { db } from './db.js'
import { ApiError } from './errors.js'

const SECRET = process.env.JWT_SECRET ?? 'dev-secret-promeni-me'

export interface AuthUser {
  user_id: string
  username: string
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { user_id: user.user_id, username: user.username },
    SECRET,
    { expiresIn: '7d' },
  )
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, SECRET)
    if (typeof payload === 'string') return null
    const user = db.users.find((u) => u.user_id === payload.user_id)
    if (!user) return null
    return { user_id: user.user_id, username: user.username }
  } catch {
    return null
  }
}

export function readAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) {
    const user = verifyToken(header.slice(7))
    if (user) res.locals.user = user
  }
  next()
}

export function requireAuth(_req: Request, res: Response, next: NextFunction) {
  if (!res.locals.user) throw new ApiError('NOT_AUTHENTICATED')
  next()
}

export function rejectAuth(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.user) throw new ApiError('LOGGED_IN')
  next()
}