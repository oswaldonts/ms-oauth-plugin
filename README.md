# ms-oauth

Fastify-focused Microsoft OAuth/OIDC workspace.

This repository contains a reusable Fastify plugin for Microsoft login plus a small demo app used to test the integration locally.

## Packages

```text
packages/ms-oauth-plugin
```

Reusable package:

- Microsoft OAuth authorization code flow.
- `state` and `nonce` protection.
- Microsoft ID token claims validation.
- App-level authorization with tenants, domains, emails, and custom hooks.
- Application JWT generation with HS256 or RS256.
- Configurable state store.
- Configurable error handling.
- Logout hooks.
- Optional Microsoft login Web Component.

See:

```text
packages/ms-oauth-plugin/README.md
packages/ms-oauth-plugin/RELEASE.md
```

## Apps

```text
apps/demo
```

Local demo app for trying the plugin in a Fastify server.

## Requirements

```text
Node.js >= 20
npm
Microsoft Entra ID app registration
```

## Install

From the repository root:

```bash
npm install
```

If your local npm config points to a private registry, make sure it can resolve public npm packages or override the registry for this install.

## Run Tests

Plugin tests:

```bash
npm test --workspace @ms-oauth/plugin
```

Or from the plugin folder:

```bash
cd packages/ms-oauth-plugin
npm test
```

## Run Demo

```bash
cd apps/demo
cp .env.example .env
npm run dev
```

Configure `.env` with your Microsoft app registration values.

Your Microsoft redirect URI must match the demo callback URL, for example:

```text
http://localhost:3000/auth/callback
```

### Demo Checklist

1. Configure Microsoft Entra ID.

   Add this redirect URI to your app registration:

   ```text
   http://localhost:3000/auth/callback
   ```

2. Configure the demo `.env`.

   ```env
   PORT=3000
   BASE_URL=http://localhost:3000
   JWT_SECRET=change-me-to-a-long-random-secret-32-chars

   MICROSOFT_CLIENT_ID=your-client-id
   MICROSOFT_CLIENT_SECRET=your-client-secret
   MICROSOFT_TENANT_ID=your-tenant-id
   MICROSOFT_REDIRECT_URI=http://localhost:3000/auth/callback
   ```

3. Start the demo.

   ```bash
   npm run dev
   ```

4. Open the login page.

   ```text
   http://localhost:3000/login
   ```

5. Test Microsoft login.

   Click the Microsoft login button. The expected flow is:

   ```text
   /auth/login
   -> Microsoft login
   -> /auth/callback
   -> /dashboard
   ```

6. Test the protected API.

   After logging in through the browser, visit:

   ```text
   http://localhost:3000/api/hello
   ```

   If you are testing with `curl`, first store a valid session cookie, then reuse it:

   ```bash
   curl -i -c cookies.txt http://localhost:3000/auth/login
   curl -i -b cookies.txt http://localhost:3000/api/hello
   ```

   Browser testing is usually easier for the Microsoft flow because it involves an interactive login.

7. Test logout.

   Submit the logout form or call:

   ```bash
   curl -i -X POST http://localhost:3000/auth/logout
   ```

   Expected result:

   ```text
   302 redirect to /login
   session cookie cleared
   ```

### Demo Troubleshooting

- If Microsoft rejects the callback, verify the redirect URI matches exactly.
- If `/auth/login` redirects with placeholder values, check your `.env`.
- If a user authenticates but is rejected, check `allowedTenantIds`, `allowedDomains`, and `allowedEmails`.
- If you run multiple demos at once, make sure each one uses a different `PORT` and matching `MICROSOFT_REDIRECT_URI`.

## Package Locally

```bash
cd packages/ms-oauth-plugin
npm pack
```

This creates a tarball like:

```text
ms-oauth-plugin-0.1.1.tgz
```

You can install it in another app:

```bash
npm install /absolute/path/to/ms-oauth-plugin-0.1.1.tgz
```

## Publish

Before publishing, update package metadata in:

```text
packages/ms-oauth-plugin/package.json
```

Check:

```text
name
author
homepage
repository.url
bugs.url
```

Then:

```bash
cd packages/ms-oauth-plugin
npm test
npm pack --dry-run
npm publish --access public
```

Use `--access public` only for public scoped packages.

## Security Notes

- Do not commit real `.env` files or Microsoft client secrets.
- Use HTTPS in production.
- Configure exact redirect URIs in Microsoft Entra ID.
- Use `allowedTenantIds`, `allowedDomains`, `allowedEmails`, or `authorizeUser` to restrict app access.
- Use a shared `stateStore` for multi-instance deployments.
- Prefer RS256 when multiple services need to verify tokens without being able to sign them.
