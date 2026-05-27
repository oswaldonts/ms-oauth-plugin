import { UnauthorizedError } from './errors.js'

export function validateMicrosoftClaims(claims, { clientId, tenantId, nonce, now = Math.floor(Date.now() / 1000) }) {
  if (!claims || typeof claims !== 'object') {
    throw new UnauthorizedError('Microsoft id token claims are missing')
  }

  if (!claims.oid) {
    throw new UnauthorizedError('Microsoft id token is missing an object id')
  }

  if (!getClaimEmail(claims)) {
    throw new UnauthorizedError('Microsoft id token is missing an email')
  }

  if (!claims.tid) {
    throw new UnauthorizedError('Microsoft id token is missing a tenant id')
  }

  if (claims.aud !== clientId) {
    throw new UnauthorizedError('Microsoft id token audience is invalid')
  }

  if (!isExpectedIssuer(claims.iss, claims.tid, tenantId)) {
    throw new UnauthorizedError('Microsoft id token issuer is invalid')
  }

  if (typeof claims.exp !== 'number' || claims.exp <= now) {
    throw new UnauthorizedError('Microsoft id token is expired')
  }

  if (nonce && claims.nonce !== nonce) {
    throw new UnauthorizedError('Invalid nonce parameter')
  }
}

export function buildUserFromClaims(claims) {
  return {
    id: claims.oid,
    email: getClaimEmail(claims),
    name: claims.name,
    tenantId: claims.tid,
  }
}

function getClaimEmail(claims) {
  return claims.preferred_username ?? claims.email ?? claims.upn
}

function isExpectedIssuer(issuer, claimTenantId, configuredTenantId) {
  if (!issuer) return false

  const validIssuers = [
    `https://login.microsoftonline.com/${claimTenantId}/v2.0`,
    `https://sts.windows.net/${claimTenantId}/`,
  ]

  if (!isMultiTenant(configuredTenantId)) {
    validIssuers.push(
      `https://login.microsoftonline.com/${configuredTenantId}/v2.0`,
      `https://sts.windows.net/${configuredTenantId}/`,
    )
  }

  return validIssuers.includes(issuer)
}

function isMultiTenant(tenantId) {
  return ['common', 'organizations', 'consumers'].includes(tenantId)
}
