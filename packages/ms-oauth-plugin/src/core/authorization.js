export async function authorizeMicrosoftUser({
  user,
  claims,
  allowedTenantIds = [],
  allowedDomains = [],
  allowedEmails = [],
  authorizeUser,
}) {
  const email = user.email?.toLowerCase()
  const domain = email?.split('@').at(1)

  if (!user.id) {
    return { allowed: false, reason: 'Microsoft account is missing an object id' }
  }

  if (!email) {
    return { allowed: false, reason: 'Microsoft account is missing an email' }
  }

  if (allowedTenantIds.length > 0 && !allowedTenantIds.includes(user.tenantId)) {
    return { allowed: false, reason: 'Tenant is not allowed' }
  }

  const normalizedAllowedDomains = allowedDomains.map(normalize)
  const normalizedAllowedEmails = allowedEmails.map(normalize)
  const hasEmailRestrictions = normalizedAllowedDomains.length > 0 || normalizedAllowedEmails.length > 0
  const isAllowedDomain = domain ? normalizedAllowedDomains.includes(domain) : false
  const isAllowedEmail = normalizedAllowedEmails.includes(email)

  if (hasEmailRestrictions && !isAllowedDomain && !isAllowedEmail) {
    return { allowed: false, reason: 'Email is not allowed' }
  }

  if (authorizeUser) {
    const result = await authorizeUser({ user, claims })
    if (!result) return { allowed: false, reason: 'User rejected by custom authorization' }
  }

  return { allowed: true }
}

function normalize(value) {
  return value.toLowerCase()
}
