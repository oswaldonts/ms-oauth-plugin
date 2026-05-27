import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryStateStore } from '../src/core/state-store.js'

test('memory state store returns stored values before ttl expires', async () => {
  const store = createMemoryStateStore()

  await store.set('state-1', { nonce: 'nonce-1' }, 1000)

  assert.deepEqual(await store.get('state-1'), { nonce: 'nonce-1' })
})

test('memory state store deletes values', async () => {
  const store = createMemoryStateStore()

  await store.set('state-1', { nonce: 'nonce-1' }, 1000)
  await store.delete('state-1')

  assert.equal(await store.get('state-1'), null)
})

test('memory state store expires values', async () => {
  const store = createMemoryStateStore()

  await store.set('state-1', { nonce: 'nonce-1' }, -1)

  assert.equal(await store.get('state-1'), null)
})

test('memory state store prunes expired values', async () => {
  const store = createMemoryStateStore()

  await store.set('expired', { nonce: 'old' }, -1)
  await store.set('active', { nonce: 'new' }, 1000)
  await store.prune()

  assert.equal(await store.get('expired'), null)
  assert.deepEqual(await store.get('active'), { nonce: 'new' })
})
