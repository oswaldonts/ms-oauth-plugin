# Stage 1 — install production dependencies only
FROM node:20.19-alpine3.21 AS deps
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json* ./
COPY packages/ms-oauth-plugin/package.json ./packages/ms-oauth-plugin/
COPY apps/demo/package.json ./apps/demo/

RUN npm install --omit=dev

# Stage 2 — minimal runtime image
FROM node:20.19-alpine3.21 AS runtime
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# node_modules includes symlink: @ms-oauth/plugin → ../../packages/ms-oauth-plugin
# So the actual plugin source must also be present at that path
COPY --from=deps /app/node_modules ./node_modules
COPY packages/ms-oauth-plugin/src ./packages/ms-oauth-plugin/src
COPY packages/ms-oauth-plugin/package.json ./packages/ms-oauth-plugin/
COPY apps/demo/src ./apps/demo/src
COPY apps/demo/package.json ./apps/demo/
COPY package.json ./

USER appuser

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

EXPOSE 3000
CMD ["node", "apps/demo/src/index.js"]
