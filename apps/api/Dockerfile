# La API y las copias de seguridad. Se construye desde la raíz del proyecto:
#   docker build -f apps/api/Dockerfile .
FROM node:26-trixie-slim AS base
RUN npm install --global pnpm@12.30.1
WORKDIR /app

FROM base AS compilar
COPY . .
RUN pnpm install --frozen-lockfile --filter "@escena/api..."
RUN pnpm --filter "@escena/api..." build

# Solo lo que hace falta para correr: sin compiladores ni herramientas de pruebas.
FROM base AS dependencias
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY packages/tipos/package.json packages/tipos/
RUN pnpm install --frozen-lockfile --prod --filter "@escena/api..."

FROM node:26-trixie-slim
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=dependencias /app /app
COPY --from=compilar /app/packages/tipos/dist /app/packages/tipos/dist
COPY --from=compilar /app/apps/api/dist ./dist
COPY apps/api/migraciones ./migraciones
# Sin permisos de administrador dentro de la máquina.
USER node
EXPOSE 3001
# Directo, sin pnpm: así recibe el aviso de apagado y termina lo que está haciendo.
CMD ["node", "dist/main.js"]
