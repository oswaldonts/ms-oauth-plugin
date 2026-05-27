import { generateKeyPairSync } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { buildToken, verifyToken } from '../src/core/token.js'

const claims = {
  oid: 'user-1',
  preferred_username: 'user@example.com',
  name: 'Example User',
  tid: 'tenant-1',
  roles: ['Admin'],
}

test('builds and verifies HS256 tokens', () => {
  const secret = 'this-is-a-long-test-secret-with-32-chars'
  const token = buildToken(claims, { algorithm: 'HS256', secret }, '1h')
  const decoded = verifyToken(token, { algorithm: 'HS256', secret })

  assert.equal(decoded.sub, claims.oid)
  assert.equal(decoded.email, claims.preferred_username)
  assert.equal(decoded.name, claims.name)
  assert.equal(decoded.tenantId, claims.tid)
  assert.deepEqual(decoded.roles, claims.roles)
  assert.equal(decoded.iss, 'ms-oauth-plugin')
})

test('keeps legacy jwtSecret string support', () => {
  const secret = 'this-is-a-long-test-secret-with-32-chars'
  const token = buildToken(claims, secret, '1h')
  const decoded = verifyToken(token, secret)

  assert.equal(decoded.sub, claims.oid)
})

test('builds and verifies RS256 tokens', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
  })

  const token = buildToken(claims, { algorithm: 'RS256', privateKey }, '1h')
  const decoded = verifyToken(token, { algorithm: 'RS256', publicKey })

  assert.equal(decoded.sub, claims.oid)
  assert.equal(decoded.email, claims.preferred_username)
})

test('rejects tokens signed with a different HS256 secret', () => {
  const token = buildToken(claims, 'this-is-a-long-test-secret-with-32-chars', '1h')

  assert.throws(() => {
    verifyToken(token, 'this-is-a-different-long-secret-value')
  }, /invalid signature/)
})
