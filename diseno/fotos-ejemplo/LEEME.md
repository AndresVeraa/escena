# Fotos del artista de ejemplo

Pon aquí las fotos originales y corre `pnpm --filter @escena/web fotos:ejemplo`. El script las convierte a WebP en `apps/web/public/demo/`, les quita los metadatos (EXIF, ubicación GPS, cámara) y sugiere los colores del degradado a partir de la portada.

| Archivo | Qué es | Recomendado |
| --- | --- | --- |
| `encabezado.jpg` | Foto del encabezado del perfil (también va en "Sobre el artista") | Horizontal, **1400 px de ancho o más** (la actual mide 1493 × 640). En celular el encabezado es casi cuadrado y se recorta hacia la derecha (cerca del 70 % del ancho), donde están el micrófono y la guitarra de la foto actual; en computador se ve casi entera. Lo importante de la escena va en el centro y la derecha. |
| `portada-entre-rios.jpg` | Portada del EP "Entre ríos" | Cuadrada, **1000 × 1000 o más**. Se recorta al centro si no es cuadrada. |

Formatos: jpg, png, webp o avif, hasta 30 MB cada una. Para otro lanzamiento, `portada-<id-del-lanzamiento>.jpg`. El script omite, con un aviso, las fotos más chicas que estos mínimos.

Las fotos actuales son escenas sin personas (un escenario en un patio y un río al atardecer). Si algún día se usan fotos con una persona real o con la obra de otra persona, hace falta su permiso escrito o una licencia que lo permita (docs/decisiones.md, "Artista de ejemplo").

Los demás artistas de ejemplo usan recortes de estas mismas dos fotos (lista `RECORTES` del script) hasta que haya más. Si cambias la portada, copia los colores sugeridos en `apps/api/src/semilla/artistas-ejemplo.ts`. Si cambias el encuadre del encabezado, ajusta `object-[70%_55%]` en `apps/web/src/componentes/perfil/EncabezadoPerfil.tsx`.
