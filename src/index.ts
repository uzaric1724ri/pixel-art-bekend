import express from 'express'
import { readAuth } from './auth.js'
import cors from 'cors'
import authRouter from './routes/auth.js'
import { errorHandler } from './errors.js'
import picturesRouter from './routes/pictures.js'
import http from 'node:http'
import { setupWebSocket } from './ws.js'

const app = express()

app.use(cors())
app.use(express.json())
app.use(readAuth)
app.use('/api/pictures', picturesRouter)

app.get('/api/health', (_req, res) => {
  res.json({ failed: false, status: 'ok' })
})

app.use('/api/auth', authRouter)

app.use(errorHandler)

const PORT = 3000

const server = http.createServer(app)
setupWebSocket(server)

server.listen(PORT, () => {
  console.log(`Server radi na http://localhost:${PORT}`)
})