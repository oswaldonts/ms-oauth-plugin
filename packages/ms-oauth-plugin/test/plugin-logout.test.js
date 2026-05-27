import assert from 'node:assert/strict'
import test from 'node:test'
import Fastify from 'fastify'
import msOauthPlugin from '../src/index.js'

const baseOptions = {
  clientId: 'client-id',
  clientSecret: 'client-secret',
  tenantId: 'tenant-id',
  redirectUri: 'http://localhost:3000/auth/callback',
  jwtSecret: 'this-is-a-long-test-secret-with-32-chars',
}

test('redirects to logoutRedirectUri on GET /auth/logout', async () => {
  const app = Fastify()

  await app.register(msOauthPlugin, {
    ...baseOptions,
    logoutRedirectUri: '/login',
  })

  const response = await app.inject({
    method: 'GET',
    url: '/auth/logout',
  })

  assert.equal(response.statusCode, 302)
  assert.equal(response.headers.location, '/login')
})

test('calls onLogout on POST /auth/logout', async () => {
  const app = Fastify()

  await app.register(msOauthPlugin, {
    ...baseOptions,
    onLogout: async (request, reply) => {
      reply.header('x-logout-hook', 'called')
      return reply.redirect('/signed-out')
    },
  })

  const response = await app.inject({
    method: 'POST',
    url: '/auth/logout',
  })

  assert.equal(response.statusCode, 302)
  assert.equal(response.headers.location, '/signed-out')
  assert.equal(response.headers['x-logout-hook'], 'called')
})
