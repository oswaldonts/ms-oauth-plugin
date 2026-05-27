import jwt from 'jsonwebtoken'

const DEFAULT_ISSUER = 'ms-oauth-plugin'

export function normalizeJwtConfig(options) {
  if (typeof options === 'string') {
    return {
      algorithm: 'HS256',
      secret: options,
    }
  }

  if (options?.jwt) return options.jwt

  if (options?.jwtSecret) {
    return {
      algorithm: 'HS256',
      secret: options.jwtSecret,
    }
  }

  return options
}

/**
 * Builds a signed JWT from Microsoft ID token claims.
 * @param {object} claims - idTokenClaims from MSAL AuthenticationResult
 * @param {object|string} jwtConfig
 * @param {string} expiresIn
 * @returns {string}
 */
export function buildToken(claims, jwtConfig, expiresIn = '8h') {
  const config = normalizeJwtConfig(jwtConfig)
  const payload = {
    sub: claims.oid,
    email: claims.preferred_username ?? claims.email ?? claims.upn,
    name: claims.name,
    tenantId: claims.tid,
    roles: claims.roles ?? [],
  }

  return jwt.sign(payload, getSigningKey(config), {
    algorithm: config.algorithm,
    expiresIn,
    issuer: DEFAULT_ISSUER,
  })
}

/**
 * Verifies a JWT issued by this plugin.
 * Throws if invalid or expired.
 * @param {string} token
 * @param {object|string} jwtConfig
 * @returns {object} decoded payload
 */
export function verifyToken(token, jwtConfig) {
  const config = normalizeJwtConfig(jwtConfig)

  return jwt.verify(token, getVerificationKey(config), {
    algorithms: [config.algorithm],
    issuer: DEFAULT_ISSUER,
  })
}

function getSigningKey(config) {
  if (config.algorithm === 'HS256') return config.secret
  if (config.algorithm === 'RS256') return config.privateKey

  throw new Error(`Unsupported JWT algorithm: ${config.algorithm}`)
}

function getVerificationKey(config) {
  if (config.algorithm === 'HS256') return config.secret
  if (config.algorithm === 'RS256') return config.publicKey ?? config.privateKey

  throw new Error(`Unsupported JWT algorithm: ${config.algorithm}`)
}
