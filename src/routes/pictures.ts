import { Router } from 'express'
import { z } from 'zod'
import { db, save, newId, type PictureRecord } from '../db.js'
import { ApiError } from '../errors.js'
import { requireAuth } from '../auth.js'

const router = Router()

const COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const MAX_SIZE = 24

const baseSchema = z.object({
  name: z.string().min(1).max(40),
  picture_data: z.array(z.array(z.string())),
})

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(25).default(10),
  page: z.coerce.number().int().min(1).default(1),
  author: z.string().optional(),
  older_first: z.enum(['true', 'false']).optional(),
})

function idOf(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '')
}

function checkPictureData(data: string[][]) {
  const n = data.length
  const ok =
    n >= 1 &&
    n <= MAX_SIZE &&
    data.every((col) => col.length === n && col.every((c) => COLOR.test(c)))
  if (!ok) throw new ApiError('BAD_PICTURE_DATA')
}

function toDto(p: PictureRecord) {
  const author = db.users.find((u) => u.user_id === p.author_id)
  return {
    picture_id: p.picture_id,
    name: p.name,
    picture_data: p.picture_data,
    author: { user_id: p.author_id, username: author?.username ?? 'unknown' },
    created_at: p.created_at,
    updated_at: p.updated_at,
  }
}

function findPicture(id: string) {
  const picture = db.pictures.find((p) => p.picture_id === id)
  if (!picture) throw new ApiError('NO_SUCH_ENTITY')
  return picture
}

function ownedPicture(id: string, userId: string) {
  const picture = findPicture(id)
  if (picture.author_id !== userId) throw new ApiError('NOT_YOURS')
  return picture
}

router.post('/', requireAuth, (req, res) => {
  const parsed = baseSchema.safeParse(req.body)
  if (!parsed.success) throw new ApiError('INVALID_DATA', parsed.error.issues)
  checkPictureData(parsed.data.picture_data)

  const now = new Date().toISOString()
  const picture: PictureRecord = {
    picture_id: newId(),
    name: parsed.data.name,
    picture_data: parsed.data.picture_data,
    author_id: res.locals.user.user_id,
    created_at: now,
    updated_at: now,
  }
  db.pictures.push(picture)
  save()

  res.json({ failed: false, picture_id: picture.picture_id })
})

router.get('/', (req, res) => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) throw new ApiError('INVALID_DATA', parsed.error.issues)
  const { limit, page, author, older_first } = parsed.data

  let list = db.pictures.filter((p) => !author || p.author_id === author)
  list = list.sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (older_first !== 'true') list.reverse()

  const slice = list.slice((page - 1) * limit, page * limit)
  res.json({ pictures: slice.map(toDto), total: list.length })
})

router.get('/:pictureId', (req, res) => {
  const picture = findPicture(idOf(req.params.pictureId))
  res.json({ failed: false, picture: toDto(picture) })
})

router.patch('/:pictureId', requireAuth, (req, res) => {
  const picture = ownedPicture(idOf(req.params.pictureId), res.locals.user.user_id)

  const parsed = baseSchema.partial().safeParse(req.body)
  if (!parsed.success) throw new ApiError('INVALID_DATA', parsed.error.issues)
  const { name, picture_data } = parsed.data

  if (picture_data !== undefined) checkPictureData(picture_data)
  if (name !== undefined) picture.name = name
  if (picture_data !== undefined) picture.picture_data = picture_data
  picture.updated_at = new Date().toISOString()
  save()

  res.json({ failed: false })
})

router.delete('/:pictureId', requireAuth, (req, res) => {
  const picture = ownedPicture(idOf(req.params.pictureId), res.locals.user.user_id)
  db.pictures = db.pictures.filter((p) => p !== picture)
  save()

  res.json({ failed: false })
})

export default router