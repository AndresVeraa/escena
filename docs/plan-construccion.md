# Plan para construir la plataforma completa

Escrito el 22 de diciembre de 2026. Objetivo: tener **toda la web funcionando en el computador**, como la usaría una persona nueva (registrarse, escuchar, seguir, crear, subir, moderar), **sin crear cuentas en servicios externos todavía**. Cuando llegue la prueba con artistas, se cambian las piezas locales por las de la nube sin tocar el resto.

## 1. Todo local, detrás de piezas intercambiables

Cada servicio externo va detrás de una interfaz con dos versiones: la local (desarrollo) y la de la nube (producción). La de producción se escribe cuando se publique.

| Necesidad | En desarrollo (sin cuentas) | En producción (después) |
| --- | --- | --- |
| Base de datos | PGlite (Postgres dentro de Node, sin instalar nada) con Drizzle | Neon |
| Archivos y audio | Carpeta local fuera del repositorio, servida por la API con URLs firmadas de corta duración | Cloudflare R2 + CDN |
| Colas | Cola en la base de datos (tabla de trabajos) | Redis + BullMQ |
| Búsqueda | Postgres con pg_trgm (tolerante a errores) | Meilisearch (si hace falta) |
| Correos (verificación, acudiente, solicitudes de fecha) | Bandeja de desarrollo en /dev/correos (solo en desarrollo; 404 en producción) | Resend |
| Límite de envíos | Postgres | Redis o Postgres |
| Audio | ffmpeg y audiowaveform locales en el worker (instalar ffmpeg con `winget install Gyan.FFmpeg` si falta); BPM y tonalidad con Essentia o, si no instala en Windows, una alternativa en JS, anotándolo | Igual, en el worker de Railway |

Reglas: las piezas locales se niegan a arrancar en producción (como ya pasa con la lista de espera y el catálogo). Datos de prueba con un script `pnpm semilla` (artistas de ejemplo, oyentes, una moderadora), sin personas reales.

## 2. Hitos

Cada hito: plan corto, construcción de corrido, pruebas (incluidas las de permisos: un usuario sin permiso recibe 401/403 y no ve datos ajenos), revisión en 375, 768 y 1280 px, "reducir movimiento" y teclado, y un reporte al final con lo que decidió solo. Las pantallas siguen los mockups de `diseno/capturas/`, las correcciones de `diseno/correcciones-para-codigo.md` y los patrones de `docs/patrones-de-diseno.md`.

**Hito 1 · Cimientos y cuentas**
- Base de datos con migraciones y semilla; el catálogo de ejemplo pasa de memoria a la base.
- Better Auth con correo y contraseña (Google y Apple quedan preparados, sin activar).
- Registro e ingreso del oyente (09), casilla de datos sin marcar y prueba de consentimiento.
- Flujo de menores de 14 a 17 (10, 11, 12): cuenta pendiente, enlace al acudiente por la bandeja de desarrollo, vence en 7 días, revocable.
- Ajustes (19): eliminar cuenta y descargar mis datos.
- Lista de espera guardada en la base (deja de estar en memoria).

**Hito 2 · Escena para oyentes**
- Perfil público con datos de la base, Seguir y guardar canciones.
- Inicio con el feed cronológico de los seguidos (13, 14); Explorar por ciudad y género (15, 16); búsqueda con "¿Quisiste decir?" (34, 35).
- Mi colección (18) y playlists (32, 33).
- Publicaciones, comentarios, reacciones y reportes (06); notificaciones (17).
- Página de canción con historia y créditos (05, 44).
- Calidad de audio en Ajustes (36).

**Hito 3 · Escena Estudio**
- Registro de creador con roles (20, 40) y verificación por moderación.
- Navegación del estudio e inicio con pendientes (55, 56, 57).
- Subida rápida (46 a 50): subida por partes que se reanuda, worker con HLS AAC 96/160/256 + FLAC si el original es sin pérdida, forma de onda, BPM y tonalidad, revisión automática, créditos con @ y confirmación (45).
- Mi música (58), editar perfil con botón dinámico y kit de prensa (23, 53), estadísticas básicas (26, 27).
- Beats con muestra protegida (43, 49) y perfiles de productor y DJ (41, 42, 52, 54).
- Agenda y solicitudes de fecha por correo (59), sin chat.
- **Mensajes entre creadores** (28): bandeja en el estudio, directos si se siguen mutuamente y como solicitud de mensaje si no (Aceptar, Eliminar, Bloquear, Reportar), con límites contra spam. Ver "Mensajes privados" en docs/decisiones.md.

**Hito 4 · Moderación**
- Panel, cola de reportes con descartar, ocultar, marcar explícito, advertir y suspender con motivo y apelación, verificación de creadores y registro de acciones (29, 30, 31).
- Consulta (solo lectura) de solicitudes de menores.

**No entra todavía:** pagos, membresía y círculo (fase 4), mensajes de oyentes y convocatorias (fase 3), app móvil, temas nuevos del reproductor.

## 3. Construido para producción desde el primer día

La meta no es una demo local: es una plataforma que se lanza. Lo local es solo para no pagar ni crear cuentas mientras se construye. Por eso, cada hito se da por terminado solo si cumple esto:

- **La versión de producción de cada pieza también queda escrita** detrás de la misma interfaz, no solo la local: Postgres de Neon (mismo esquema y migraciones de Drizzle que PGlite), almacenamiento S3 para Cloudflare R2, correos con Resend y límites en Postgres o Redis. Se prueban con dobles de prueba (sin cuentas reales) y se activan solo con variables de entorno.
- **La compilación de producción pasa** (`pnpm build`) y la CSP de producción no bloquea nada.
- **Migraciones seguras:** solo hacia adelante, sin borrar datos, y probadas sobre una base con datos de la semilla.
- **Variables de entorno validadas** al arrancar; `.env.example` actualizado con cada variable nueva y una línea que explica de dónde sale.
- **Pruebas automáticas en GitHub Actions** en cada push (tipos, lint, pruebas y compilación), cuando el repositorio esté en GitHub.
- **Errores y registros listos para Sentry**, sin datos personales.
- **Revisión contra docs/seguridad.md** con su reporte.
- **Nada que solo funcione en desarrollo** fuera de lo marcado como tal (bandeja de correos, calibrador, /diseno), y todo eso responde 404 en producción.

## 4. Hito 5 · Lanzamiento

Plan detallado (aprobado): `docs/hito-5.md`. Cómo publicar: `docs/desplegar.md`. Temas legales: `docs/para-el-abogado.md`.

Cuando los hitos 1 a 4 estén listos:

1. Crear las cuentas (Neon, Cloudflare R2, Resend, Railway) y cargar las variables de entorno.
2. **Un solo ambiente cerrado** en Railway, donde los artistas de Cúcuta prueban y que después se abre. Sin la semilla: trae cuentas con una contraseña conocida y solo funciona en la base local. Los artistas entran con cuentas reales y código de fundador.
3. Revisión legal (abogado): privacidad, términos, flujo de menores, contenido explícito, sets de DJ, y moderación (plazos, prueba y denuncia de contenido sexual con menores).
4. Prueba de carga básica, copia de seguridad y restauración de la base.
5. Dominio, HTTPS, HSTS y correo de contacto real.
6. Revisión completa contra OWASP Top 10.
7. **Prueba de penetración hecha por una persona experta, antes de abrir al público.** Sobre el ambiente de prueba, con permiso por escrito y sin datos reales. No se abre hasta corregir lo grave y que esa persona lo vuelva a comprobar.
8. **Documento `docs/como-esta-protegido.md`:** explica en lenguaje sencillo cómo están protegidos el inicio de sesión, los permisos, los mensajes y los datos de menores. Ya hay una primera versión; se actualiza con lo que encuentre la prueba.
9. Abrir: "Muy pronto" con la lista de espera, y luego el lanzamiento con los artistas fundadores.

La app móvil (Expo) llega en la fase 4 y usa la misma API, así que todo lo que se construye ahora le sirve.

## 5. Cuidado con el computador

El equipo tiene poca memoria libre. Usar PGlite en vez de Docker, no dejar procesos de prueba encendidos al terminar, y si hace falta medir rendimiento, hacerlo con una compilación de producción y apagarla después.
