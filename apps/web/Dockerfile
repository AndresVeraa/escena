# La web. Se construye desde la raíz del proyecto:
#   docker build -f apps/web/Dockerfile --build-arg API_URL=… .
FROM node:26-trixie-slim AS base
RUN npm install --global pnpm@12.30.1
WORKDIR /app

FROM base AS compilar
# Railway entrega las variables al compilar solo si se piden aquí. Ninguna es secreta.
ARG API_URL
ARG ORIGEN_ARCHIVOS
ARG PORTADA
ARG NEXT_PUBLIC_CORREO_CONTACTO
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN pnpm install --frozen-lockfile --filter "@escena/web..."
# Sin alguna variable, esto se detiene y dice cuál falta. Lo temporal no va en la imagen.
RUN pnpm --filter "@escena/web..." build && rm -rf apps/web/.next/cache

FROM base AS dependencias
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/tipos/package.json packages/tipos/
COPY packages/diseno/package.json packages/diseno/
COPY packages/config/package.json packages/config/
RUN pnpm install --frozen-lockfile --prod --filter "@escena/web..."

FROM node:26-trixie-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/apps/web
COPY --from=dependencias /app /app
COPY --from=compilar /app/packages/tipos/dist /app/packages/tipos/dist
COPY --from=compilar /app/packages/diseno/dist /app/packages/diseno/dist
COPY --from=compilar --chown=node:node /app/apps/web/.next ./.next
COPY apps/web/public ./public
COPY apps/web/next.config.ts ./
COPY apps/web/src/config ./src/config
USER node
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
