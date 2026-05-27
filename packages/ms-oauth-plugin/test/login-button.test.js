import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'

const buttonScript = await readFile(new URL('../src/adapters/http/static/login-button.js', import.meta.url), 'utf8')

test('login button supports customization attributes', () => {
  assert.match(buttonScript, /observedAttributes/)
  assert.match(buttonScript, /theme/)
  assert.match(buttonScript, /size/)
  assert.match(buttonScript, /full-width/)
  assert.match(buttonScript, /disabled/)
})

test('login button uses configurable login path', () => {
  assert.match(buttonScript, /login-path/)
  assert.match(buttonScript, /window\.location\.href = loginPath/)
})

test('login button avoids redefining the custom element', () => {
  assert.match(buttonScript, /customElements\.get\('ms-login-button'\)/)
})

test('login button exposes CSS custom properties', () => {
  assert.match(buttonScript, /--ms-login-font-family/)
  assert.match(buttonScript, /--ms-login-light-bg/)
  assert.match(buttonScript, /--ms-login-dark-bg/)
})
