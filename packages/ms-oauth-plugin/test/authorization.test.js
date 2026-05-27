import assert from 'node:assert/strict'
import test from 'node:test'
import { authorizeMicrosoftUser } from '../src/core/authorization.js'

const user = {
  id: 'user-1',
  email: 'person@example.com',
  name: 'Example User',
  tenantId: 'tenant-1',
}

const claims = {
  oid: user.id,
  preferred_username: user.email,
  name: user.name,
  tid: user.tenantId,
}

test('allows users when no restrictions are configured', async () => {
  const result = await authorizeMicrosoftUser({ user, claims })

  assert.deepEqual(result, { allowed: true })
})

test('rejects users from tenants outside allowedTenantIds', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    allowedTenantIds: ['tenant-2'],
  })

  assert.equal(result.allowed, false)
  assert.equal(result.reason, 'Tenant is not allowed')
})

test('allows users from allowed tenants', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    allowedTenantIds: ['tenant-1'],
  })

  assert.deepEqual(result, { allowed: true })
})

test('allows users by allowed email domain', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    allowedDomains: ['example.com'],
  })

  assert.deepEqual(result, { allowed: true })
})

test('allows specific external emails even when domain does not match', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    allowedDomains: ['internal.com'],
    allowedEmails: ['person@example.com'],
  })

  assert.deepEqual(result, { allowed: true })
})

test('rejects users outside allowed domains and emails', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    allowedDomains: ['internal.com'],
    allowedEmails: ['other@example.com'],
  })

  assert.equal(result.allowed, false)
  assert.equal(result.reason, 'Email is not allowed')
})

test('supports custom authorizeUser hook', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    authorizeUser: async ({ user }) => user.email === 'person@example.com',
  })

  assert.deepEqual(result, { allowed: true })
})

test('rejects when custom authorizeUser hook returns false', async () => {
  const result = await authorizeMicrosoftUser({
    user,
    claims,
    authorizeUser: async () => false,
  })

  assert.equal(result.allowed, false)
  assert.equal(result.reason, 'User rejected by custom authorization')
})
