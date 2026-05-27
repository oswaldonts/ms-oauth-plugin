import 'dotenv/config'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import msOauthPlugin from '@ms-oauth/plugin'

const app = Fastify({ logger: true })

const port = Number(process.env.PORT ?? 3000)
const baseUrl = process.env.BASE_URL ?? `http://localhost:${port}`
const jwtSecret = process.env.JWT_SECRET

await app.register(cookie)

await app.register(jwt, {
  secret: jwtSecret,
  cookie: {
    cookieName: 'session',
    signed: false,
  },
})

await app.register(msOauthPlugin, {
  clientId: process.env.MICROSOFT_CLIENT_ID,
  clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
  tenantId: process.env.MICROSOFT_TENANT_ID,
  redirectUri: process.env.MICROSOFT_REDIRECT_URI ?? `${baseUrl}/auth/callback`,
  jwt: {
    algorithm: 'HS256',
    secret: jwtSecret,
  },
  allowedTenantIds: parseList(process.env.MICROSOFT_ALLOWED_TENANT_IDS),
  allowedDomains: parseList(process.env.MICROSOFT_ALLOWED_DOMAINS),
  allowedEmails: parseList(process.env.MICROSOFT_ALLOWED_EMAILS),
  errorRedirectUri: process.env.MICROSOFT_ERROR_REDIRECT_URI ?? '/login?error=oauth',
  logoutRedirectUri: process.env.MICROSOFT_LOGOUT_REDIRECT_URI ?? '/login',
  onSuccess: ({ token }, reply) => {
    reply.setCookie('session', token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60,
    })

    return reply.redirect('/dashboard')
  },
  onLogout: async (_request, reply) => {
    reply.clearCookie('session', { path: '/' })
    return reply.redirect(process.env.MICROSOFT_LOGOUT_REDIRECT_URI ?? '/login')
  },
})

app.decorate('authenticate', async function authenticate(request, reply) {
  try {
    await request.jwtVerify()
  } catch {
    return reply.redirect('/login')
  }
})

app.get('/', async (_request, reply) => {
  return reply.redirect('/login')
})

app.get('/login', async (request, reply) => {
  const errorMessage = request.query.error
    ? '<p role="alert">Microsoft login could not be completed.</p>'
    : ''

  reply.type('text/html')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Microsoft OAuth Login</title>
  </head>
  <body>
    <main>
      <h1>Sign in</h1>
      ${errorMessage}
      <script type="module" src="/auth/button.js"></script>
      <ms-login-button label="Sign in with Microsoft" full-width></ms-login-button>
    </main>
  </body>
</html>`
})

app.get('/dashboard', { preHandler: [app.authenticate] }, async (request, reply) => {
  reply.type('text/html')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Dashboard</title>
  </head>
  <body>
    <main>
      <h1>Signed in</h1>
      <p>Hello, ${escapeHtml(request.user.name ?? request.user.email)}</p>
      <form method="post" action="/auth/logout">
        <button type="submit">Sign out</button>
      </form>
    </main>
  </body>
</html>`
})

app.get('/api/me', { preHandler: [app.authenticate] }, async (request) => {
  return {
    user: request.user,
  }
})

await app.listen({ port, host: '0.0.0.0' })

function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
