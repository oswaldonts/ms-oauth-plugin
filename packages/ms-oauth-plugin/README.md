# @ms-oauth/plugin

Fastify plugin for Microsoft OAuth/OIDC login. It redirects users to Microsoft, validates the OAuth callback, creates an application JWT, and exposes an optional drop-in Microsoft login button.

## Features

- Fastify plugin.
- Microsoft authorization code flow through `@azure/msal-node`.
- `state` and `nonce` protection.
- JWT issued by your application after Microsoft authentication.
- Optional tenant, domain, email, and custom authorization checks.
- Configurable state store for production deployments.
- Optional web component login button served from the plugin.

## Install

```bash
npm install @ms-oauth/plugin
```

For local development from this repository:

```json
{
  "dependencies": {
    "@ms-oauth/plugin": "file:/absolute/path/to/ms-oauth-plugin"
  }
}
```

## Microsoft App Registration

Create an app registration in Microsoft Entra ID and configure a redirect URI:

```text
http://localhost:3000/auth/callback
```

For production, use your public HTTPS URL:

```text
https://example.com/auth/callback
```

You need:

```text
MICROSOFT_CLIENT_ID
MICROSOFT_CLIENT_SECRET
MICROSOFT_TENANT_ID
MICROSOFT_REDIRECT_URI
JWT_SECRET
```

## Basic Usage

```js
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import msOauthPlugin from '@ms-oauth/plugin'

const app = Fastify({ logger: true })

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
  redirectUri: process.env.MICROSOFT_REDIRECT_URI,
  jwt: {
    algorithm: 'HS256',
    secret: jwtSecret,
  },
  errorRedirectUri: '/login?error=oauth',
  logoutRedirectUri: '/login',
  onLogout: async (request, reply) => {
    reply.clearCookie('session', { path: '/' })
    return reply.redirect('/login')
  },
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
})
```

## Login Button

The plugin serves a web component script:

```html
<script type="module" src="/auth/button.js"></script>
<ms-login-button
  label="Sign in with Microsoft"
  theme="light"
  size="md"
  full-width>
</ms-login-button>
```

Clicking the button redirects to:

```text
/auth/login
```

You can customize the path:

```html
<ms-login-button
  label="Continue with Microsoft"
  login-path="/auth/login"
  theme="dark"
  size="lg">
</ms-login-button>
```

Supported attributes:

- `label`: button text.
- `login-path`: target URL. Defaults to `/auth/login`.
- `theme`: `light` or `dark`.
- `size`: `sm`, `md`, or `lg`.
- `full-width`: makes the button fill its container.
- `disabled`: renders a disabled button.

The component exposes CSS custom properties such as `--ms-login-font-family`, `--ms-login-border-radius`, `--ms-login-light-bg`, and `--ms-login-dark-bg` for app-level styling.

## Protecting Routes

This plugin issues an application JWT. Your app should verify that JWT on protected routes.

```js
app.decorate('authenticate', async function authenticate(request, reply) {
  try {
    await request.jwtVerify()
  } catch {
    return reply.code(401).send({ error: 'Unauthorized' })
  }
})

app.get('/api/hello', { preHandler: [app.authenticate] }, async (request) => {
  return {
    message: `Hello, ${request.user.name}`,
    user: {
      id: request.user.sub,
      email: request.user.email,
    },
  }
})
```

## Authorization Options

Microsoft authentication proves identity. Your application still decides who is allowed to enter.

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  allowedTenantIds: ['00000000-0000-0000-0000-000000000000'],
  allowedDomains: ['example.com'],
  allowedEmails: ['consultant@external.com'],
})
```

Rules:

- `allowedTenantIds`: if set, `claims.tid` must match one of these tenants.
- `allowedDomains`: if set, the user's email domain must match.
- `allowedEmails`: if set, the user's email can match directly.
- `allowedDomains` and `allowedEmails` are combined as an OR condition.

For custom logic:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  authorizeUser: async ({ user, claims }) => {
    return user.email.endsWith('@example.com') || claims.roles?.includes('Forms.Admin')
  },
})
```

## Microsoft Claims Validation

After MSAL exchanges the authorization code for Microsoft tokens, the plugin validates the returned ID token claims before issuing your application JWT.

It checks:

- `aud` matches your configured `clientId`.
- `iss` is a Microsoft issuer for the token tenant.
- `tid` is present.
- `oid` is present.
- email is present through `preferred_username`, `email`, or `upn`.
- `exp` has not passed.
- `nonce` matches the login attempt.

This validation is intentionally separate from app-level authorization. Claim validation answers "is this Microsoft identity response acceptable?", while authorization options answer "is this user allowed into my app?".

## JWT Algorithms

The plugin issues your application's JWT after Microsoft authentication succeeds.

For simple apps, use `HS256` with a long shared secret:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt: {
    algorithm: 'HS256',
    secret: process.env.JWT_SECRET,
  },
})
```

For distributed systems, use `RS256` so the app signs with a private key and other services can verify with a public key:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt: {
    algorithm: 'RS256',
    privateKey: process.env.JWT_PRIVATE_KEY,
    publicKey: process.env.JWT_PUBLIC_KEY,
  },
})
```

Use `HS256` when one backend both signs and verifies tokens. Use `RS256` when multiple services need to verify tokens without knowing the private signing key.

The legacy `jwtSecret` option is still supported and maps to `HS256`:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwtSecret: process.env.JWT_SECRET,
})
```

## Error Handling

By default, OAuth callback errors are thrown and handled by Fastify's error handler.

For user-facing apps, redirect back to your login page:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  errorRedirectUri: '/login?error=oauth',
})
```

For full control, use `onError`:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  onError: async (error, request, reply) => {
    request.log.warn({ error }, 'Microsoft OAuth failed')
    return reply.redirect('/login?error=oauth')
  },
})
```

`onError` takes priority over `errorRedirectUri`.

## Logout

The plugin registers:

```text
GET /auth/logout
POST /auth/logout
```

By default, logout redirects to `logoutRedirectUri`:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  logoutRedirectUri: '/login',
})
```

For real session cleanup, provide `onLogout`:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  logoutRedirectUri: '/login',
  onLogout: async (request, reply) => {
    reply.clearCookie('session', { path: '/' })
    return reply.redirect('/login')
  },
})
```

The plugin does not clear cookies automatically because applications may store sessions differently.

## State Store

The plugin stores temporary OAuth state and nonce values between `/auth/login` and `/auth/callback`.

By default it uses an in-memory store. This is fine for local development and simple single-instance deployments.

For multi-instance production deployments, provide a shared store such as Redis or a database.

The store interface is:

```js
{
  async set(key, value, ttlMs) {},
  async get(key) {},
  async delete(key) {},
  async prune() {}, // optional
}
```

Redis-style example:

```js
await app.register(msOauthPlugin, {
  clientId,
  clientSecret,
  tenantId,
  redirectUri,
  jwt,
  stateStore: {
    async set(key, value, ttlMs) {
      await redis.set(`oauth:state:${key}`, JSON.stringify(value), {
        PX: ttlMs,
      })
    },

    async get(key) {
      const value = await redis.get(`oauth:state:${key}`)
      return value ? JSON.parse(value) : null
    },

    async delete(key) {
      await redis.del(`oauth:state:${key}`)
    },
  },
})
```

The plugin also exports the default memory store:

```js
import { createMemoryStateStore } from '@ms-oauth/plugin'
```

## Example App

A runnable Fastify example is available in:

```text
examples/fastify-basic
```

Run it locally:

```bash
cd examples/fastify-basic
npm install
cp .env.example .env
npm run dev
```

Then open:

```text
http://localhost:3000/login
```

Make sure your Microsoft app registration has this redirect URI:

```text
http://localhost:3000/auth/callback
```

## Options

```js
{
  clientId: string,
  clientSecret: string,
  tenantId: string,
  redirectUri: string,
  jwt?: {
    algorithm: 'HS256',
    secret: string,
  } | {
    algorithm: 'RS256',
    privateKey: string,
    publicKey?: string,
  },
  jwtSecret?: string,
  scopes?: string[],
  prefix?: string,
  expiresIn?: string,
  allowedTenantIds?: string[],
  allowedDomains?: string[],
  allowedEmails?: string[],
  errorRedirectUri?: string,
  logoutRedirectUri?: string,
  stateStore?: {
    set(key, value, ttlMs),
    get(key),
    delete(key),
    prune?(),
  },
  authorizeUser?: async ({ user, claims }) => boolean,
  onError?: async (error, request, reply) => unknown,
  onLogout?: async (request, reply) => unknown,
  onSuccess?: ({ user, token }, reply) => unknown,
}
```

Defaults:

```js
{
  scopes: ['openid', 'profile', 'email', 'User.Read'],
  prefix: '/auth',
  expiresIn: '8h',
  allowedTenantIds: [],
  allowedDomains: [],
  allowedEmails: [],
  logoutRedirectUri: '/',
  stateStore: createMemoryStateStore(),
}
```

## Security Notes

- Use HTTPS in production.
- Use a long random HS256 secret with at least 32 characters, or a secure RS256 key pair.
- Store `MICROSOFT_CLIENT_SECRET` securely.
- Configure exact redirect URIs in Microsoft Entra ID.
- Use `allowedTenantIds`, `allowedDomains`, `allowedEmails`, or `authorizeUser` for app-level authorization.
- Use a shared `stateStore` for multi-instance deployments.
- Set cookies as `httpOnly`, `secure`, and with an appropriate `sameSite` policy.
- Clear application sessions in `onLogout`.

## Testing

```bash
npm test
```

The test suite covers:

- JWT signing and verification with HS256.
- JWT signing and verification with RS256.
- Legacy `jwtSecret` compatibility.
- Microsoft claims validation.
- Tenant, domain, email, and custom authorization.
- State store TTL behavior.
- OAuth error handling.
- Logout hooks.
- Login button script behavior.

## Publishing Checklist

Before publishing, update `package.json` metadata:

- `author`
- `homepage`
- `repository.url`
- `repository.directory`
- `bugs.url`

Then verify the package contents:

```bash
npm pack --dry-run
```

## Flow

```text
GET /auth/login
  -> generates state + nonce
  -> redirects to Microsoft

GET /auth/callback?code=...&state=...
  -> verifies state
  -> exchanges code for Microsoft tokens
  -> validates Microsoft id token claims
  -> builds application user
  -> runs authorization checks
  -> signs application JWT
  -> calls onSuccess or returns JSON
```
