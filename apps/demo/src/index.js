import Fastify from 'fastify'
import fastifyCookie from '@fastify/cookie'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import msOauth, { verifyToken } from '@ms-oauth/plugin'

const __dirname = dirname(fileURLToPath(import.meta.url))
const indexHtml = readFileSync(join(__dirname, 'views/index.html'), 'utf8')
const welcomeHtml = readFileSync(join(__dirname, 'views/welcome.html'), 'utf8')

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

await app.register(fastifyCookie)

// await app.register(msOauth, {
//   clientId: process.env.MS_CLIENT_ID,
//   clientSecret: process.env.MS_CLIENT_SECRET,
//   tenantId: process.env.MS_TENANT_ID,
//   redirectUri: process.env.MS_REDIRECT_URI ?? 'http://localhost:3000/auth/callback',
//   jwtSecret: process.env.JWT_SECRET,
//   onSuccess: async ({ user, token }, reply) => {
//     reply
//       .setCookie('auth_token', token, {
//         httpOnly: true,
//         secure: process.env.NODE_ENV === 'production',
//         sameSite: 'lax',
//         path: '/',
//         maxAge: 60 * 60 * 8, // 8 hours, matches JWT expiry
//       })
//       .redirect('/welcome')
//   },
// })

app.get('/health', async (request, reply) => {
  reply.send({ status: 'ok' })
})

app.get('/', async (request, reply) => {
  reply.type('text/html').send(indexHtml)
})

app.get('/welcome', async (request, reply) => {
  const token = request.cookies.auth_token
  if (!token) return reply.redirect('/')

  try {
    const user = verifyToken(token, process.env.JWT_SECRET)
    const html = welcomeHtml
      .replace('{{name}}', user.name ?? 'User')
      .replace('{{email}}', user.email ?? '')
    reply.type('text/html').send(html)
  } catch {
    reply.clearCookie('auth_token').redirect('/')
  }
})

app.get('/api/me', async (request, reply) => {
  const token = request.cookies.auth_token
  if (!token) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Not authenticated' })

  try {
    const user = verifyToken(token, process.env.JWT_SECRET)
    reply.send({ data: user })
  } catch {
    reply.clearCookie('auth_token').status(401).send({ error: 'UNAUTHORIZED', message: 'Token expired' })
  }
})

app.get('/logout', async (request, reply) => {
  reply.clearCookie('auth_token', { path: '/' }).redirect('/')
})

app.setErrorHandler((err, request, reply) => {
  request.log.error({ err }, 'request error')
  reply.status(err.statusCode ?? 500).send({
    error: err.code ?? 'INTERNAL_ERROR',
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  })
})

const port = Number(process.env.PORT) || 3000
await app.listen({ port, host: '0.0.0.0' })
