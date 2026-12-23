# Fotos del artista de ejemplo

Pon aquí las fotos originales y corre `pnpm --filter @escena/web fotos:ejemplo`. El script las convierte a WebP en `apps/web/public/demo/`, les quita los metadatos (EXIF, ubicación GPS, cámara) y sugiere los colores del degradado.

| Archivo | Qué es | Recomendado |
| --- | --- | --- |
| `encabezado.jpg` | Foto del encabezado del perfil (también va en "Sobre el artista") | Horizontal, 2400 px de ancho o más. La cara en el tercio de arriba: en celular se recorta a lo alto y en computador a lo ancho, siempre conservando la parte de arriba. |
| `portada-entre-rios.jpg` | Portada del EP "Entre ríos" | Cuadrada, 1000 × 1000 o más. Se recorta al centro si no es cuadrada. |

Formatos: jpg, png, webp o avif, hasta 30 MB cada una. Para otro lanzamiento, `portada-<id-del-lanzamiento>.jpg`.

**Antes de usarlas:** si en las fotos aparece una persona real o una obra de otra persona, hace falta su permiso escrito o una licencia que permita usarlas (docs/decisiones.md, "Artista de ejemplo"). El perfil sigue diciendo que el artista no existe.

Después de correr el script, cambia `FOTOS_EJEMPLO` en `apps/api/src/catalogo/datos-ejemplo.ts` a `FOTOS_REALES` y los colores por los sugeridos.
