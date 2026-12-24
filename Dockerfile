FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && COREPACK_HOME=/opt/corepack corepack prepare pnpm@10.28.1 --activate
ENV COREPACK_HOME=/opt/corepack
WORKDIR /app
FROM base AS build
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --no-frozen-lockfile
COPY . .
RUN pnpm build
FROM base
ENV NODE_ENV=production
COPY --from=build /app /app
USER node
CMD ["node",".output/server/index.mjs"]
