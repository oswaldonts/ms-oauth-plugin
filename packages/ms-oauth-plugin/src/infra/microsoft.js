import { ConfidentialClientApplication } from '@azure/msal-node'
import { randomBytes } from 'node:crypto'

export function createMsalClient({ clientId, clientSecret, tenantId }) {
  return new ConfidentialClientApplication({
    auth: {
      clientId,
      authority: `https://login.microsoftonline.com/${tenantId}`,
      clientSecret,
    },
    system: {
      loggerOptions: {
        loggerCallback: () => {},
        logLevel: 3, // Error only — logging goes through Fastify/Pino
        piiLoggingEnabled: false,
      },
    },
  })
}

export function generateState() {
  return randomBytes(32).toString('hex')
}

export function generateNonce() {
  return randomBytes(32).toString('hex')
}

export async function getAuthCodeUrl(client, { redirectUri, scopes, state, nonce }) {
  return client.getAuthCodeUrl({ redirectUri, scopes, state, nonce })
}

export async function acquireTokenByCode(client, { code, redirectUri, scopes }) {
  return client.acquireTokenByCode({ code, redirectUri, scopes })
}
