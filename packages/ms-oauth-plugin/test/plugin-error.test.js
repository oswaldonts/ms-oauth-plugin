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

test('redirects to errorRedirectUri when callback state is invalid', async () => {
  const app = Fastify()

  await app.register(msOauthPlugin, {
    ...baseOptions,
    errorRedirectUri: '/login?error=oauth',
  })

  const response = await app.inject({
    method: 'GET',
    url: '/auth/callback?code=test-code&state=bad-state',
  })

  assert.equal(response.statusCode, 302)
  assert.equal(response.headers.location, '/login?error=oauth')
})

test('calls onError when callback fails', async () => {
  const app = Fastify()

  await app.register(msOauthPlugin, {
    ...baseOptions,
    onError: async (error, request, reply) => {
      return reply.code(418).send({
        code: error.code,
        message: error.message,
      })
    },
  })

  const response = await app.inject({
    method: 'GET',
    url: '/auth/callback?code=test-code&state=bad-state',
  })

  assert.equal(response.statusCode, 418)
  assert.deepEqual(response.json(), {
    code: 'UNAUTHORIZED',
    message: 'Invalid or expired state parameter',
  })
})
