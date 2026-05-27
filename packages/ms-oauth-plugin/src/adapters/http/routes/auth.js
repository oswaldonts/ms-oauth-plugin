import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateState, generateNonce, getAuthCodeUrl, acquireTokenByCode } from '../../../infra/microsoft.js'
import { buildToken } from '../../../core/token.js'
import { authorizeMicrosoftUser } from '../../../core/authorization.js'
import { buildUserFromClaims, validateMicrosoftClaims } from '../../../core/claims.js'
import { UnauthorizedError } from '../../../core/errors.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const buttonScript = readFileSync(join(__dirname, '../static/login-button.js'), 'utf8')

const STATE_TTL_MS = 10 * 60 * 1000 // 10 minutes

export async function authRoutes(fastify, { msalClient, config }) {
  const {
    redirectUri,
    clientId,
    tenantId,
    scopes,
    jwt,
    expiresIn,
    allowedTenantIds,
    allowedDomains,
    allowedEmails,
    stateStore,
    errorRedirectUri,
    logoutRedirectUri,
    authorizeUser,
    onError,
    onLogout,
    onSuccess,
  } = config

  // Serve the web component script
  fastify.get('/button.js', async (request, reply) => {
    reply.type('application/javascript').send(buttonScript)
  })

  fastify.get('/logout', async (request, reply) => {
    return handleLogout(request, reply, { logoutRedirectUri, onLogout })
  })

  fastify.post('/logout', async (request, reply) => {
    return handleLogout(request, reply, { logoutRedirectUri, onLogout })
  })

  // Step 1: redirect user to Microsoft
  fastify.get('/login', async (request, reply) => {
    await stateStore.prune?.()

    const state = generateState()
    const nonce = generateNonce()

    await stateStore.set(state, { nonce }, STATE_TTL_MS)

    const url = await getAuthCodeUrl(msalClient, { redirectUri, scopes, state, nonce })
    reply.redirect(url)
  })

  // Step 2: Microsoft redirects back with code + state
  fastify.get('/callback', async (request, reply) => {
    try {
      return await handleCallback(request, reply)
    } catch (error) {
      return handleAuthError(error, request, reply, { errorRedirectUri, onError })
    }
  })

  async function handleCallback(request, reply) {
    const { code, state, error, error_description: errorDesc } = request.query

    if (error) {
      request.log.warn({ error, errorDesc }, 'microsoft auth error')
      throw new UnauthorizedError(errorDesc ?? 'Authentication failed')
    }

    const loginAttempt = state ? await stateStore.get(state) : null
    if (!loginAttempt) {
      throw new UnauthorizedError('Invalid or expired state parameter')
    }
    await stateStore.delete(state)

    const result = await acquireTokenByCode(msalClient, { code, redirectUri, scopes })
    const claims = result.idTokenClaims

    validateMicrosoftClaims(claims, {
      clientId,
      tenantId,
      nonce: loginAttempt.nonce,
    })

    const user = buildUserFromClaims(claims)

    const authorization = await authorizeMicrosoftUser({
      user,
      claims,
      allowedTenantIds,
      allowedDomains,
      allowedEmails,
      authorizeUser,
    })

    if (!authorization.allowed) {
      request.log.warn(
        { userId: user.id, tenantId: user.tenantId, reason: authorization.reason },
        'microsoft user not authorized',
      )
      throw new UnauthorizedError(authorization.reason)
    }

    const token = buildToken(claims, jwt, expiresIn)

    request.log.info({ userId: user.id, tenantId: user.tenantId }, 'user authenticated')

    if (onSuccess) return onSuccess({ user, token }, reply)

    // Default: return token as JSON
    reply.send({ data: { token, user } })
  }
}

async function handleAuthError(error, request, reply, { errorRedirectUri, onError }) {
  request.log.warn({ error }, 'microsoft auth callback failed')

  if (onError) return onError(error, request, reply)

  if (errorRedirectUri) {
    return reply.redirect(errorRedirectUri)
  }

  throw error
}

async function handleLogout(request, reply, { logoutRedirectUri, onLogout }) {
  if (onLogout) return onLogout(request, reply)

  return reply.redirect(logoutRedirectUri)
}
