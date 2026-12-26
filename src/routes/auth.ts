import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { db, save, newId } from '../db.js'
import { ApiError } from '../errors.js'
import { rejectAuth, signToken } from '../auth.js'

const router = Router()

const credentialsSchema = z.object({
  username: z.string().min(2).max(32),
  password: z.string().min(8).max(128),
})

router.post('/register', rejectAuth, async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body)
  if (!parsed.success) throw new ApiError('INVALID_DATA', parsed.error.issues)
  const { username, password } = parsed.data

  if (db.users.some((u) => u.username === username)) {
    throw new ApiError('DUPLICATE_USERNAME')
  }

  const user = {
    user_id: newId(),
    username,
    password_hash: await bcrypt.hash(password, 10),
  }
  db.users.push(user)
  save()

  res.json({ failed: false, user_id: user.user_id })
})

router.post('/login', rejectAuth, async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body)
  if (!parsed.success) throw new ApiError('INVALID_DATA', parsed.error.issues)
  const { username, password } = parsed.data

  const user = db.users.find((u) => u.username === username)
  const passwordOk = user ? await bcrypt.compare(password, user.password_hash) : false
  if (!user || !passwordOk) throw new ApiError('INCORRECT_CREDENTIALS')

  res.json({
    failed: false,
    token: signToken(user),
    user_id: user.user_id,
    username: user.username,
  })
})

export default router