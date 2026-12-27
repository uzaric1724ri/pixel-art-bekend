import type http from 'node:http'
import { WebSocketServer, WebSocket } from 'ws'
import { z } from 'zod'
import { db } from './db.js'
import { verifyToken, type AuthUser } from './auth.js'

interface Client {
  cid: string
  ws: WebSocket
  user: AuthUser
}

interface Room {
  live: string[][]
  clients: Map<string, Client>
}

const COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const rooms = new Map<string, Room>()
let nextCid = 1

const messageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('pixel'),
    x: z.number().int(),
    y: z.number().int(),
    color: z.string().regex(COLOR),
  }),
  z.object({
    type: z.literal('cursor'),
    x: z.number().int().nullable(),
    y: z.number().int().nullable(),
  }),
])

function send(ws: WebSocket, msg: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

function broadcast(room: Room, msg: unknown, exceptCid?: string) {
  for (const c of room.clients.values()) {
    if (c.cid !== exceptCid) send(c.ws, msg)
  }
}

export function setupWebSocket(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '', 'http://localhost')
    const token = url.searchParams.get('token') ?? ''
    const pictureId = url.searchParams.get('picture') ?? ''

    const user = verifyToken(token)
    if (!user) {
      ws.close(4001, 'NOT_AUTHENTICATED')
      return
    }

    const picture = db.pictures.find((p) => p.picture_id === pictureId)
    if (!picture) {
      ws.close(4004, 'NO_SUCH_ENTITY')
      return
    }

    let found = rooms.get(pictureId)
    if (!found) {
      found = { live: structuredClone(picture.picture_data), clients: new Map() }
      rooms.set(pictureId, found)
    }
    const room = found

    const client: Client = { cid: String(nextCid++), ws, user }

    send(ws, {
      type: 'init',
      cid: client.cid,
      picture_data: room.live,
      users: [...room.clients.values()].map((c) => ({
        cid: c.cid,
        username: c.user.username,
      })),
    })

    room.clients.set(client.cid, client)
    broadcast(room, { type: 'join', cid: client.cid, username: user.username }, client.cid)

    ws.on('message', (raw) => {
      let json: unknown
      try {
        json = JSON.parse(raw.toString())
      } catch {
        return
      }
      const parsed = messageSchema.safeParse(json)
      if (!parsed.success) return
      const msg = parsed.data

      if (msg.type === 'pixel') {
        const col = room.live[msg.x]
        if (!col || msg.y < 0 || msg.y >= col.length) return
        col[msg.y] = msg.color
        broadcast(
          room,
          { type: 'pixel', cid: client.cid, x: msg.x, y: msg.y, color: msg.color },
          client.cid,
        )
      } else {
        broadcast(room, { type: 'cursor', cid: client.cid, x: msg.x, y: msg.y }, client.cid)
      }
    })

    ws.on('close', () => {
      room.clients.delete(client.cid)
      broadcast(room, { type: 'leave', cid: client.cid })
      if (room.clients.size === 0) rooms.delete(pictureId)
    })
  })
}