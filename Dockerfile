# Claude Code teaches the lessons. It is pinned, because its options change between versions.
FROM node:24-alpine AS claude
RUN apk add --no-cache bash \
	&& npm install --global @anthropic-ai/claude-code@2.1.355 \
	&& npm cache clean --force
# Its sign-in and sessions; compose.yaml keeps them in a volume.
ENV CLAUDE_CONFIG_DIR=/claude
# What encrypts the keys people enter, likewise.
RUN mkdir -m 700 /claude /secret && chown node:node /claude /secret

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Used by compose.dev.yaml for hot reload.
FROM claude AS dev
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
CMD ["npm", "run", "dev"]

# Also runs the tests, see compose.dev.yaml.
FROM deps AS build
COPY . .
RUN npm run build

# Tests on phone browsers, see compose.dev.yaml. The version matches @playwright/test.
FROM mcr.microsoft.com/playwright:v1.66.1-noble AS phone
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY --from=build /app/build ./build
COPY . .

FROM node:24-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM claude AS app
WORKDIR /app
ENV NODE_ENV=production
# For files people import. src/hooks.server.ts allows much less everywhere else.
ENV BODY_SIZE_LIMIT=100M
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json ./
COPY drizzle ./drizzle
# Run on their own, see apart.ts.
COPY src/lib/server/anki ./src/lib/server/anki
COPY src/lib/server/pdf ./src/lib/server/pdf
COPY src/lib/server/web ./src/lib/server/web
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --start-interval=1s \
	CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "build"]
