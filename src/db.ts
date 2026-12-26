import fs from 'node:fs'
import { randomUUID } from 'node:crypto'

export interface UserRecord {
  user_id: string
  username: string
  password_hash: string
}

export interface PictureRecord {
  picture_id: string
  name: string
  picture_data: string[][]
  author_id: string
  created_at: string
  updated_at: string
}

interface Data {
  users: UserRecord[]
  pictures: PictureRecord[]
}

const FILE = 'data.json'

function load(): Data {
  if (!fs.existsSync(FILE)) return { users: [], pictures: [] }
  return JSON.parse(fs.readFileSync(FILE, 'utf-8'))
}

export const db: Data = load()

export function save() {
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2))
}

export function newId() {
  return randomUUID()
}