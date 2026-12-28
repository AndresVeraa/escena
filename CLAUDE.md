# Escena — guía para Claude Code

Escena es una red social de música que conecta a **artistas independientes** con sus **fans**. Cada artista tiene un perfil personalizable que también es su portafolio (enlaces a Spotify, YouTube, Apple Music, SoundCloud), publica lo que quiere, y su música suena en un **reproductor interactivo con temas** (tocadiscos, casete…). El protagonista es el artista, no la plataforma.

Lanzamiento en **Cúcuta y Norte de Santander**, Colombia. Interfaz en **español**. Proyecto personal de una persona: priorizar lo simple y mantenible.

## Documentos que debes leer antes de trabajar

- @docs/decisiones.md — todas las decisiones de producto, negocio, legales y técnicas. Son definitivas salvo que el usuario diga lo contrario.
- @diseno/tokens-de-diseno.md — colores, tipografías, espacios, radios, sombras y el estilo inmersivo (oscuro por defecto).
- @docs/plan-construccion.md — los hitos para construir la plataforma completa.
- @diseno/correcciones-para-codigo.md — diferencias entre los mockups y lo aprobado. **Si un mockup y este archivo se contradicen, manda este archivo.**
- `diseno/capturas/` — mockups numerados (01 a 39) y especificaciones por grupo (`grupo-*-especificaciones.md`). Ábrelos cuando construyas una pantalla. Los textos deformados de las imágenes no cuentan: usa los de las especificaciones.

## Stack

Monorepo con **pnpm** y **Turborepo**, todo en **TypeScript**.

```
apps/web      Next.js (App Router) + Tailwind + Motion. Va primero.
apps/api      NestJS, monolito modular, API REST con OpenAPI.
apps/worker   Procesamiento de audio con ffmpeg (HLS AAC 96/160/256 kbps + FLAC sin pérdida) y Essentia (BPM, energía).
apps/movil    Expo (React Native). Fase 4, no empezar todavía.
packages/     tipos compartidos, cliente de la API, sistema de diseño (tokens en Tailwind).
```

- Base de datos: PostgreSQL (Neon) con Drizzle y pgvector.
- Colas y caché: Redis con BullMQ.
- Archivos y audio: Cloudflare R2 + CDN. El audio nunca pasa por el backend: el cliente sube directo con URL firmada y reproduce HLS desde la CDN.
- Búsqueda: Meilisearch (tolerante a errores de escritura).
- Autenticación: Better Auth (Google, Apple, correo).
- Animación del reproductor: ilustraciones realistas por capas (WebP) movidas solo con `transform` desde un motor físico propio (`temas/<tema>/motor.ts`), con un manifiesto por tema; Rive queda para después (necesita un archivo diseñado en su editor y permitir WebAssembly en la CSP). Despliegue: Railway (el plan gratis de Vercel no permite uso comercial).
- Enlaces entre plataformas: API de Odesli (song.link).

## Reglas del monolito modular

- Módulos: cuentas, catálogo, reproducción, social, enlaces, búsqueda, moderación (y pagos en la fase 4).
- Cada módulo es dueño de sus tablas; los demás le piden datos por su interfaz, nunca directo a la base.
- Los módulos se avisan con eventos internos (por ejemplo, `cancion.publicada`).
- El backend no guarda estado en memoria.

## Reglas de diseño y accesibilidad (no negociables)

- Estilo **inmersivo, oscuro por defecto** (`#0B0D10`), degradado del artista extraído de su portada, velo oscuro de al menos 50% detrás de todo texto sobre foto o degradado.
- Contraste mínimo **4,5:1** (WCAG AA). Texto de lectura mínimo **16 px**. Área táctil mínima **44 × 44 px**.
- Acciones importantes con ícono **y** palabra. Todo gesto (girar, arrastrar) tiene un botón equivalente.
- Respetar `prefers-reduced-motion`: degradados quietos y transiciones en fundido de 150 ms.
- Blur solo en la barra del reproductor y en las barras de navegación.
- Público de 14 a más de 60 años: lenguaje claro, sin jerga.
- Mobile first; diseñar y probar en 375, 768 y 1280 px.

## Reglas de producto que el código debe respetar

- Para los artistas todo es gratis. Solo artistas independientes, dueños de su música (confirman en el registro y en cada subida).
- En el lanzamiento no hay pagos ni propinas, y los oyentes no tienen mensajes privados; entre creadores sí (directos si se siguen mutuamente, si no como solicitud que se acepta), según docs/decisiones.md. Nunca se pide dinero sin dar algo a cambio.
- Feed en orden cronológico, solo de artistas seguidos, sin anuncios.
- Menores de 14 a 17: cuenta pendiente hasta que el acudiente autoriza desde un enlace (Ley 1581 de 2012); sin contenido explícito ni mensajes privados; perfil privado por defecto.
- Toda casilla de consentimiento empieza sin marcar. Se guarda prueba de cada autorización.
- No prometer en textos de la interfaz funciones que no existen.

## Seguridad (siempre)

- @docs/seguridad.md — reglas obligatorias. Aplícalas en cada tarea sin que te lo pidan.
- Nada se permite por defecto: cada endpoint exige sesión salvo los públicos declarados, y cada petición comprueba en el backend que el recurso es del usuario o que su rol lo permite.
- Validar toda entrada con zod; nunca confiar en el cliente para precios, roles, dueños o estados.
- Ningún secreto en el código. No leas ni muestres archivos `.env`.
- Si una tarea pide algo inseguro, avísalo y propone la alternativa segura antes de seguir.
- Al terminar cada función, dime qué riesgos revisaste y qué pruebas de permisos agregaste.

## Forma de trabajar

- Responde siempre en español, también en los resúmenes y reportes.
- Antes de una tarea grande, propón un plan corto y espera aprobación. Aprobado el plan de un hito de docs/plan-construccion.md, trabaja de corrido hasta terminarlo.
- **Autonomía:** decide tú los detalles técnicos y de diseño menores (duraciones, nombres internos, estructura de archivos, librerías pequeñas ya estándar, textos de ayuda) y anótalos en tu reporte. Pregunta solo lo que toque producto, dinero, temas legales, datos personales, seguridad o algo difícil de deshacer.
- Trabaja por fases (ver la hoja de ruta en `docs/decisiones.md`); no adelantes funciones de fases futuras.
- Commits pequeños y descriptivos, en español.
- Explica las decisiones técnicas en lenguaje sencillo: el usuario está aprendiendo.
- No guardes claves ni secretos en el repositorio: usa `.env` (está en `.gitignore`) y deja un `.env.example`.
