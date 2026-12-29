# El worker de audio, con ffmpeg. Se construye desde la raíz del proyecto:
#   docker build -f apps/worker/Dockerfile .
FROM node:26-trixie-slim AS base
RUN npm install --global pnpm@12.30.1
WORKDIR /app

FROM base AS compilar
COPY . .
RUN pnpm install --frozen-lockfile --filter "@escena/worker..."
RUN pnpm --filter "@escena/worker..." build

FROM base AS dependencias
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/worker/package.json apps/worker/
COPY packages/tipos/package.json packages/tipos/
COPY packages/config/package.json packages/config/
RUN pnpm install --frozen-lockfile --prod --filter "@escena/worker..."

FROM node:26-trixie-slim
RUN apt-get update \
  && apt-get install --yes --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app/apps/worker
COPY --from=dependencias /app /app
COPY --from=compilar /app/packages/tipos/dist /app/packages/tipos/dist
COPY --from=compilar /app/apps/worker/dist ./dist
USER node
CMD ["node", "dist/main.js"]
