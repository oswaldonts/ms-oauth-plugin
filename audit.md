# Project Audit: ms-oauth
_Date: 2026-05-12_

---

## What this project does

A Node.js monorepo containing a reusable Fastify plugin (`@ms-oauth/plugin`) that implements Microsoft OAuth 2.0 login using MSAL. The plugin handles the full OAuth authorization code flow: redirects the user to Microsoft, validates the state parameter on return, exchanges the code for tokens, extracts ID token claims, and issues a signed JWT. A companion demo app (`@ms-oauth/demo`) shows how to wire the plugin into a Fastify server with cookie-based session management and a minimal HTML frontend including a web component login button.

---

## How it runs today

- **Entry point:** `apps/demo/src/index.js`
- **Dev:** `docker compose up` (uses `Dockerfile.dev`, hot-reload via `node --watch`, source mounted as volume)
- **Prod:** `docker build -f Dockerfile` + `node apps/demo/src/index.js`
- **No CI/CD, no registry push** — production build is manual
- No `Makefile` or scripts folder

---

## Structure

```
ms-oauth/
├── package.json                         # npm workspace root (no scripts)
├── Dockerfile                           # multi-stage prod image
├── Dockerfile.dev                       # single-stage dev image
├── compose.yml                          # dev compose only
├── .gitignore / .dockerignore
│
├── packages/ms-oauth-plugin/            # publishable Fastify plugin
│   └── src/
│       ├── index.js                     # plugin entry, Zod options validation
│       ├── adapters/http/
│       │   ├── routes/auth.js           # /login, /callback, /button.js routes
│       │   └── static/login-button.js  # <ms-login-button> web component
│       ├── core/
│       │   ├── token.js                 # buildToken / verifyToken (JWT)
│       │   └── errors.js               # AppError, UnauthorizedError
│       └── infra/
│           └── microsoft.js            # MSAL client wrapper
│
└── apps/demo/                           # demo Fastify server
    ├── package.json
    ├── .env                             # ← REAL CREDENTIALS (see Critical)
    ├── .env.example
    └── src/
        ├── index.js                     # server bootstrap, routes
        └── views/
            ├── index.html               # login page with <ms-login-button>
            └── welcome.html             # post-login page
```

---

## Dependency inventory

| Package | Version | Location |
|---|---|---|
| Node.js | `>=20` (image: 20.19) | engines |
| fastify | 5.3.2 | demo |
| @fastify/cookie | 11.0.2 | demo |
| pino | 9.5.0 | demo |
| pino-pretty | 11.3.0 | demo (devDep) |
| @ms-oauth/plugin | `*` | demo |
| @azure/msal-node | 2.16.2 | plugin |
| fastify-plugin | 5.0.1 | plugin |
| jsonwebtoken | 9.0.2 | plugin |
| zod | 3.24.2 | plugin |

---

## Issues found

### Critical (security or data risk)

- **Real Azure credentials in `apps/demo/.env`** — `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, and `JWT_SECRET` are all populated with real values (lines 6–16). If this repository is ever initialized as git and pushed, they go with it. The `.gitignore` excludes `.env` correctly, but the file exists on disk with live secrets and could be accidentally committed if someone stages with `git add -A` before verifying.
- **XSS via unsanitized template substitution in `welcome.html`** — `apps/demo/src/index.js:49–51` does raw string `.replace('{{name}}', user.name)` and `.replace('{{email}}', user.email)` into HTML. If a Microsoft account name or email contains `<script>` or HTML entities, it renders as markup. The values originate from a verified JWT, so the attack surface requires a compromised token or account name, but the pattern is unsafe.

### High (operational risk)

- **Plugin registration is commented out in the demo** (`apps/demo/src/index.js:16–33`) — the entire `msOauth` block is disabled. The demo server starts and serves routes, but there is no way to complete an OAuth flow because `/auth/login` and `/auth/callback` are never registered. The demo does not demonstrate the plugin.
- **In-memory OAuth state store does not survive restarts or scale horizontally** — `packages/ms-oauth-plugin/src/adapters/http/routes/auth.js:18` uses a `Map` (`pendingStates`) that lives in process memory. Any restart clears all pending states, breaking in-flight logins. Two instances of the server cannot share state.
- **No production compose or deployment configuration** — `compose.yml` is dev-only (mounts source, uses `Dockerfile.dev`). There is no `compose.prod.yml`, no registry, no documented production run path.

### Medium (maintainability and standards)

- **`"@ms-oauth/plugin": "*"` wildcard version** — `apps/demo/package.json:13`. Wildcard resolves correctly in the workspace today, but signals that no version contract is enforced. If the package is ever published or the workspace structure changes, this breaks silently.
- **MSAL logger is completely suppressed** (`packages/ms-oauth-plugin/src/infra/microsoft.js:11`: `loggerCallback: () => {}`) — MSAL errors (token failures, network issues, config problems) produce no log output at all. Fastify logs the eventual thrown error, but MSAL's internal diagnostic information is discarded.
- **No tests of any kind** — no unit tests for `token.js` or `errors.js`, no integration test for the OAuth flow, no test runner configured in either `package.json`.
- **No README** — no setup instructions, no explanation of what the plugin does, how to configure it, or what Azure App Registration settings are required.

### Low (quality and documentation)

- **No CHANGELOG** — no version history or release notes.
- **No CI/CD pipeline** — no `.github/workflows` or equivalent. Builds and tests (once they exist) run only locally.
- **`Dockerfile.dev` has no `HEALTHCHECK`** — the prod Dockerfile has one (`wget -qO- http://localhost:3000/health`); the dev image does not. Minor inconsistency.
- **Root `package.json` has no scripts** — `npm run dev` or `npm start` at the workspace root do nothing; users must know to `docker compose up` or `cd apps/demo && npm run dev`.

---

## Gap vs standards

| Area | Current state | Standard |
|---|---|---|
| Architecture | Clean adapters → core → infra separation in plugin | Met |
| Secrets | Real credentials in `.env` on disk; `.gitignore` present | `.env` must never hold real secrets — use secret manager or pass at runtime only |
| Docker | Multi-stage prod image, non-root user, health check, pinned tag | Met for prod; dev image missing health check |
| Versions | All pinned except `"*"` for internal workspace dep | Exact versions everywhere |
| Logging | Fastify/Pino structured logging | Met; MSAL logging silenced is a gap |
| Errors | Typed errors + centralized handler | Met |
| HTML output | Raw string replacement into HTML | Use a template engine or escape before injection |
| Tests | None | Unit tests for core logic; integration test for OAuth flow |
| Docs | No README, no CHANGELOG | README with setup + CHANGELOG |
| State store | In-memory Map | External store (Redis or DB) for multi-instance |

---

## Remediation plan

```
[1] Rotate and externalize the committed credentials
What: The live MS_CLIENT_SECRET and JWT_SECRET in apps/demo/.env must be
      rotated immediately in Azure portal and regenerated. Replace .env values
      with placeholders matching .env.example. Going forward, pass secrets via
      environment injection at runtime only — never store real values in files
      on disk inside the repo.
Why: Live credentials in a file that could be accidentally committed (or is
     already shared via other means like cloud sync) is a critical security
     exposure.
Risk of change: low — runtime behavior unchanged; only the secret values rotate
Skill reference: node skill (Configuration / Secrets section)
Depends on: nothing — do this first

[2] Escape HTML output in welcome.html
What: In apps/demo/src/index.js lines 49–51, replace the raw .replace() calls
      with a small escapeHtml() helper that converts <, >, &, ", ' to their
      HTML entities before injecting name and email into the template.
Why: Raw string injection into HTML is an XSS vector. Even with a verified JWT,
     the pattern is unsafe and sets a bad precedent.
Risk of change: low — purely defensive; only affects rendering of special chars
Skill reference: node skill (Security section)
Depends on: nothing

[3] Uncomment and wire up the msOauth plugin registration in the demo
What: Restore the commented-out app.register(msOauth, {...}) block in
      apps/demo/src/index.js lines 16–33. The plugin is fully implemented;
      the demo just needs to use it.
Why: The demo is the primary integration test and documentation for the plugin.
     With registration commented out, the OAuth flow cannot be exercised at all.
Risk of change: low — restores intended behavior; no new code
Skill reference: node skill
Depends on: [1] secrets must be valid and present in .env

[4] Add README
What: Write README.md at the repo root covering: what the project is, Azure App
      Registration prerequisites (required settings, redirect URI format), how
      to copy .env.example → .env and fill in values, how to run with
      docker compose up and how to run the plugin in a real app.
Why: Without a README, setup requires reading all source files. The Azure config
     requirements in particular are non-obvious.
Risk of change: none — new file only
Skill reference: node skill (Documentation section)
Depends on: nothing

[5] Pin the internal package version
What: Change "@ms-oauth/plugin": "*" in apps/demo/package.json to
      "@ms-oauth/plugin": "0.1.0" (matching the current version in
      packages/ms-oauth-plugin/package.json).
Why: Wildcard versions are resolved by npm workspaces today but communicate no
     version contract and break if the workspace structure changes.
Risk of change: low — behavior identical in a workspace; adds explicitness
Skill reference: node skill (Dependency management)
Depends on: nothing

[6] Surface MSAL diagnostic logging
What: In packages/ms-oauth-plugin/src/infra/microsoft.js line 11, change the
      loggerCallback from () => {} to a function that forwards MSAL log lines
      to a passed-in Pino logger instance (or at minimum logs at level >= Error).
Why: MSAL errors (expired client secret, misconfigured authority, network issues)
     are silently discarded. Debugging auth failures requires guesswork.
Risk of change: low — additive only; changes log output not behavior
Skill reference: node skill (Observability)
Depends on: nothing

[7] Add unit tests for core logic
What: Add a test runner (e.g. node:test or vitest) to packages/ms-oauth-plugin.
      Write tests for: buildToken produces a verifiable JWT with correct claims;
      verifyToken rejects expired/tampered tokens; UnauthorizedError sets correct
      statusCode and code.
Why: token.js and errors.js are the security-critical core of the plugin and
     have zero test coverage.
Risk of change: low — new files only
Skill reference: node skill (Testing section)
Depends on: nothing

[8] Replace in-memory state store with an external store
What: Extract the pendingStates Map in adapters/http/routes/auth.js into an
      injectable interface. Provide a default in-memory implementation and
      document how to swap it for Redis or another shared store. Add a
      stateStore option to the plugin OptionsSchema.
Why: The current Map is cleared on every restart and is not shared across
     multiple server instances. OAuth flows in progress during a restart fail
     silently.
Risk of change: medium — changes plugin API (additive, not breaking)
Skill reference: node skill (Architecture)
Depends on: [7] tests should cover state validation before refactoring it

[9] Add production compose and document the build/deploy path
What: Add compose.prod.yml (or a compose override) that uses the prod
      Dockerfile, passes env vars via env_file or environment block with
      placeholders, and documents image tagging. Add a note in the README on
      how to build and push to a registry.
Why: There is no documented path from source to a running production container.
     The current compose.yml is dev-only.
Risk of change: low — new file, no changes to existing config
Skill reference: docker skill
Depends on: [4] README should reference the prod compose

[10] Add CI pipeline
What: Add .github/workflows/ci.yml (or equivalent) that runs npm install and
      the test suite on push and pull request. Optionally add a build step to
      verify the prod Dockerfile builds cleanly.
Why: Without CI, broken code ships silently and tests (once added) are never
     automatically run.
Risk of change: low — new file only
Skill reference: node skill (CI section)
Depends on: [7] tests must exist before CI can run them
```
