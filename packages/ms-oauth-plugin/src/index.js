import fp from 'fastify-plugin'
import { z } from 'zod'
import { createMsalClient } from './infra/microsoft.js'
import { authRoutes } from './adapters/http/routes/auth.js'
import { createMemoryStateStore } from './core/state-store.js'
import { normalizeJwtConfig } from './core/token.js'

export { buildToken, verifyToken } from './core/token.js'
export { authorizeMicrosoftUser } from './core/authorization.js'
export { buildUserFromClaims, validateMicrosoftClaims } from './core/claims.js'
export { createMemoryStateStore } from './core/state-store.js'

const JwtConfigSchema = z.discriminatedUnion('algorithm', [
  z.object({
    algorithm: z.literal('HS256'),
    secret: z.string().min(32, 'jwt.secret must be at least 32 characters'),
  }),
  z.object({
    algorithm: z.literal('RS256'),
    privateKey: z.string().min(1),
    publicKey: z.string().min(1).optional(),
  }),
])

const OptionsSchema = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  tenantId: z.string().min(1),
  redirectUri: z.string().url(),
  jwtSecret: z.string().min(32, 'jwtSecret must be at least 32 characters').optional(),
  jwt: JwtConfigSchema.optional(),
  scopes: z.array(z.string()).default(['openid', 'profile', 'email', 'User.Read']),
  prefix: z.string().default('/auth'),
  expiresIn: z.string().default('8h'),
  allowedTenantIds: z.array(z.string()).default([]),
  allowedDomains: z.array(z.string()).default([]),
  allowedEmails: z.array(z.string()).default([]),
  stateStore: z.object({
    set: z.function(),
    get: z.function(),
    delete: z.function(),
    prune: z.function().optional(),
  }).default(createMemoryStateStore),
  errorRedirectUri: z.string().optional(),
  logoutRedirectUri: z.string().default('/'),
  authorizeUser: z.function().optional(),
  onError: z.function().optional(),
  onLogout: z.function().optional(),
  onSuccess: z.function().optional(),
}).superRefine((options, context) => {
  if (!options.jwt && !options.jwtSecret) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Either jwt or jwtSecret must be provided',
      path: ['jwt'],
    })
  }
})

async function msOauthPlugin(fastify, options) {
  const config = OptionsSchema.parse(options)
  config.jwt = normalizeJwtConfig(config)

  const msalClient = createMsalClient({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    tenantId: config.tenantId,
  })

  await fastify.register(authRoutes, {
    prefix: config.prefix,
    msalClient,
    config,
  })
}

export default fp(msOauthPlugin, {
  name: 'ms-oauth-plugin',
  fastify: '>=4.0.0',
})
