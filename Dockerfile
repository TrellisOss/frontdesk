# SvelteKit BFF — front desk, consent portal, sender upload, summary viewer.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

FROM node:22-alpine
RUN adduser -D -u 10001 app
USER app
WORKDIR /app
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
# ORIGIN must be set to the public URL (fly.toml env) or every form action
# fails SvelteKit's CSRF origin check.
CMD ["node", "build/index.js"]
