import assert from 'node:assert/strict'
import test from 'node:test'
import { buildUserFromClaims, validateMicrosoftClaims } from '../src/core/claims.js'

const validClaims = {
  aud: 'client-1',
  exp: 2_000_000_000,
  iss: 'https://login.microsoftonline.com/tenant-1/v2.0',
  name: 'Example User',
  nonce: 'nonce-1',
  oid: 'user-1',
  preferred_username: 'person@example.com',
  tid: 'tenant-1',
}

const validationOptions = {
  clientId: 'client-1',
  tenantId: 'tenant-1',
  nonce: 'nonce-1',
  now: 1_900_000_000,
}

test('validates expected Microsoft id token claims', () => {
  assert.doesNotThrow(() => {
    validateMicrosoftClaims(validClaims, validationOptions)
  })
})

test('rejects missing claims', () => {
  assert.throws(() => {
    validateMicrosoftClaims(null, validationOptions)
  }, /claims are missing/)
})

test('rejects invalid audience', () => {
  assert.throws(() => {
    validateMicrosoftClaims({ ...validClaims, aud: 'other-client' }, validationOptions)
  }, /audience is invalid/)
})

test('rejects invalid issuer', () => {
  assert.throws(() => {
    validateMicrosoftClaims({ ...validClaims, iss: 'https://issuer.example.com' }, validationOptions)
  }, /issuer is invalid/)
})

test('allows multi-tenant issuer when tenantId is common', () => {
  assert.doesNotThrow(() => {
    validateMicrosoftClaims(validClaims, {
      ...validationOptions,
      tenantId: 'common',
    })
  })
})

test('rejects expired claims', () => {
  assert.throws(() => {
    validateMicrosoftClaims({ ...validClaims, exp: 100 }, validationOptions)
  }, /expired/)
})

test('rejects invalid nonce', () => {
  assert.throws(() => {
    validateMicrosoftClaims({ ...validClaims, nonce: 'other-nonce' }, validationOptions)
  }, /Invalid nonce/)
})

test('rejects missing object id', () => {
  const { oid, ...claims } = validClaims

  assert.throws(() => {
    validateMicrosoftClaims(claims, validationOptions)
  }, /missing an object id/)
})

test('rejects missing email', () => {
  const { preferred_username, ...claims } = validClaims

  assert.throws(() => {
    validateMicrosoftClaims(claims, validationOptions)
  }, /missing an email/)
})

test('builds application user from Microsoft claims', () => {
  assert.deepEqual(buildUserFromClaims(validClaims), {
    id: 'user-1',
    email: 'person@example.com',
    name: 'Example User',
    tenantId: 'tenant-1',
  })
})
