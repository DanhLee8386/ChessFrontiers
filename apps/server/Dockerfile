FROM node:20-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/engine/package.json packages/engine/
COPY packages/protocol/package.json packages/protocol/
COPY packages/skill-data/package.json packages/skill-data/
COPY apps/server/package.json apps/server/

RUN pnpm install --frozen-lockfile --filter @skillchess/server...

COPY packages/engine packages/engine
COPY packages/protocol packages/protocol
COPY packages/skill-data packages/skill-data
COPY apps/server apps/server

RUN pnpm --filter @skillchess/server... build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY --from=build /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/server ./apps/server

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

CMD ["node", "apps/server/dist/index.js"]
