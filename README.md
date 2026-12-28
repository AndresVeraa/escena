# Escena

Red social de música que conecta a artistas independientes con sus fans: perfil personalizable, publicaciones, reproductor interactivo con temas (tocadiscos, casete y otros) y enlaces a todas las plataformas.

## Estructura de la carpeta

```
Escena.co/
├── CLAUDE.md        ← guía para Claude Code (reglas del proyecto)
├── README.md        ← este archivo
├── docs/            ← análisis, decisiones, seguridad y configuración del entorno
│   ├── decisiones.md
│   ├── seguridad.md
│   ├── configurar-entorno.md
│   ├── Contexto Escena para diseno UX.md   (texto para pegar en Gemini)
│   └── Proyecto de plataforma musical análisis y arquitectura.pdf
└── diseno/
    ├── tokens-de-diseno.md          ← colores, tipografías, espacios…
    ├── correcciones-para-codigo.md  ← manda sobre los mockups
    └── capturas/                    ← mockups numerados (01 a 39) y especificaciones
```

El código vive en un monorepo (pnpm + Turborepo):

```
apps/web       ← Next.js (la web, va primero)
apps/api       ← NestJS (backend modular)
apps/worker    ← procesamiento de audio (más adelante)
apps/movil     ← Expo (la app, fase 4)
packages/      ← tipos, sistema de diseño y configuración compartidos
```

## Abrirlo en tu computador

```
pnpm install
pnpm dev
```

- Web: http://localhost:3000 · API: http://localhost:3001
- La base de datos vive en la carpeta `.escena` de tu usuario, fuera del repositorio. La primera vez se crea sola con datos de prueba.
- Los correos no se envían: se ven en http://localhost:3000/dev/correos
- `pnpm moderadores` da el permiso de administración a una cuenta (con la API apagada). Después se entra por `/moderacion`.
- `pnpm semilla` vuelve a cargar los datos de prueba. Detén antes `pnpm dev`: solo un programa puede usar la base a la vez. Las cuentas de prueba están en `apps/api/src/semilla/semilla.ts`.

## Cómo vamos a trabajar

1. Las pantallas se diseñan en Gemini y las aprobadas se guardan en `diseno/capturas/` con número y nombre.
2. Claude revisa las capturas contra lo decidido (usabilidad, responsivo, roles, normas) y anota los ajustes en `diseno/correcciones-para-codigo.md`.
3. Se programa por fases, con un plan corto aprobado antes de cada tarea grande y commits pequeños en español.

## Hoja de ruta

1. **Prototipo:** página de artista, temas tocadiscos y casete, enlaces a mano.
2. **Lanzamiento:** todo gratis, 30 a 50 artistas fundadores, perfiles, feed, historias y demos, página "Muy pronto".
3. **Comunidad:** notificaciones, temas desbloqueables, chat entre músicos, enlaces automáticos.
4. **Membresía:** círculos de fans, regalos, contenido exclusivo y app móvil.

Orden de trabajo acordado: primero la página "Muy pronto" (para recibir la lista de espera mientras se invita a los fundadores) y luego el perfil del artista con el tocadiscos.
