# Escena — decisiones del proyecto

Resumen de todo lo decidido en la etapa de análisis y diseño (diciembre de 2026). El documento completo, con el análisis de mercado y la competencia, está en Claude: https://claude.ai/artifact/EA2z7LDSsRQR1sc8aaDUVF

## Qué es

- Red social de música centrada en la conexión entre artistas independientes y sus fans.
- El perfil del artista es también su portafolio: biografía, discografía, historia de cada canción, fechas de conciertos y enlaces a todas sus plataformas.
- Lo que solo está aquí: la historia detrás de cada canción, los demos, las versiones acústicas, las notas de voz y el día a día del artista.
- No compite con Spotify: lo complementa. Spotify es donde se escucha; Escena es donde se conoce al artista. Escena manda a los fans a las demás plataformas.
- Mercado real: los fans fieles de artistas independientes. Los primeros artistas a buscar son los que ya tienen una comunidad fiel, aunque sea pequeña.

## Público y lanzamiento

- Público objetivo: de 18 a más de 60 años. Edad mínima para tener cuenta: 14.
- Ciudad de lanzamiento: Cúcuta y Norte de Santander.
- **Arranque cerrado:** no se importan artistas ni catálogos de otras plataformas. Primero entran solo artistas emergentes locales invitados con código de fundador; cuando haya unos 30 con perfil completo, se abre al público y todos comparten su enlace el mismo día. Mientras tanto, el público ve la página "Muy pronto" con lista de espera.
- **Perfil autocompletado:** el artista pega el enlace de su perfil de Spotify y Escena llena su foto, discografía y enlaces (vía Odesli). No prueba identidad: la verificación la hace un moderador.

## Usuarios

| Perfil              | Qué necesita                         | ¿Paga?                      |
| ------------------- | ------------------------------------ | --------------------------- |
| El que solo escucha | Música de fondo                      | No                          |
| El que descubre     | Música nueva, la escena de su ciudad | A veces                     |
| El de conciertos    | Fechas y beneficios                  | Sí, si recupera lo que paga |
| El fan fiel         | Estar cerca del artista              | Sí                          |
| El músico           | Mostrarse y conectar                 | Nunca                       |

Roles del sistema: visitante, fan con cuenta, fan del círculo (fase 4), artista, moderador.

## Funciones

- **Perfil del artista:** personalizable (portada, colores, tema del reproductor, orden de secciones), publicaciones (foto, texto, video, nota de voz, adelanto; con canción adjunta opcional), pestañas Publicaciones · Música · Fechas · Sobre mí.
- **Botón junto a "Seguir"** que elige el artista: Boletas, Merch, Contratar o Compartir.
- **Reproductor con temas:** un solo motor de audio con varias pieles. Para el lanzamiento: tocadiscos y casete. Después: bolsillo con rueda, MP3 de llavero, radio antigua, rocola, minimalista. Diseños originales que evocan la época sin copiar productos reales.
- **Feed:** cronológico, solo de artistas seguidos, sin anuncios. Lema: "Sin anuncios, y tu feed sin algoritmos".
- **Explorar y buscar:** por ciudad, género y artista; tolerante a errores; resultados de artistas, canciones y playlists.
- **Playlists de los fans:** crear, editar, reordenar, compartir; públicas o privadas.
- **Comentarios y reacciones**, con menú "⋯" para reportar. Las respuestas del artista llevan marca "Artista".
- **Calidad de sonido igual para todos, sin pagar:** calidad alta (AAC 256 kbps) por defecto, también con datos móviles; baja sola solo si la conexión es muy lenta. Opción "Sin pérdida" (FLAC) en Ajustes, solo con wifi por defecto, en canciones subidas en WAV o FLAC.
- **Estudio del artista:** inicio con resumen semanal (visitas, escuchas, seguidores, clics a plataformas), editar perfil, crear publicación, subir canción, estadísticas.
- **Mensajes privados (actualizado el 28 de diciembre de 2026, a partir de lo que dijeron un artista y un productor de Cúcuta):**
  - **Los oyentes no envían ni reciben mensajes privados** en el lanzamiento. Un artista conocido recibiría una avalancha de mensajes. Los oyentes siguen comentando y reaccionando en lo público.
  - **Entre creadores (artistas, productores, beatmakers, DJs) sí hay mensajes, desde el lanzamiento, dentro de Escena Estudio:**
    - si se siguen mutuamente, el mensaje llega directo a la bandeja;
    - si no, llega como **solicitud de mensaje** (como en Instagram): quien lo recibe ve el primer mensaje y decide **Aceptar**, **Eliminar** o **Bloquear**; quien lo envía no puede mandar más hasta que lo acepten y no sabe si fue leído;
    - siempre con "Bloquear" y "Reportar", y cada creador puede desactivar las solicitudes de quien no sigue.
  - Límite de solicitudes nuevas por día por cuenta, para evitar spam. Las cuentas recién creadas o sin verificar tienen un límite más bajo.
  - Sin mensajes para menores de 18.
  - Solo texto y enlaces en el lanzamiento (sin archivos ni audios), para no convertir los mensajes en una vía para compartir música ajena; los enlaces se muestran con aviso si salen de Escena.
  - Los mensajes son datos personales: se incluyen en "Descargar mis datos", se borran con la cuenta y la política de privacidad lo explica. Moderación solo revisa una conversación cuando alguien la reporta, y queda en el registro de acciones.
  - En la fase 4 se evaluará que los miembros del círculo (mayores de 18) puedan escribirle al artista que apoyan.
- **Administración:** panel general, moderación (descartar, ocultar, marcar como explícito, advertir, suspender con motivo y apelación; registro de acciones), verificación de artistas, consulta de solicitudes de menores.

## Modelo de negocio

- Para los artistas, todo es gratis siempre. Escena no se queda con ningún porcentaje de lo que ganan fuera.
- **Lanzamiento:** todo gratis para todos. El contenido exclusivo lleva el aviso "Gratis durante el lanzamiento".
- **Fase 4, membresía de fans:** 6.000 COP al mes o 60.000 al año. Fans fundadores: 48.000 al año para siempre (solo anual).
- **Círculo de fans fieles:** como los "mejores amigos" de Instagram. Lo normal es público; lo exclusivo solo lo ve el círculo. Con la membresía, el fan entra al círculo de cada artista que elige apoyar, sin límite.
- **Reparto:** se descuenta la comisión de la pasarela; del resto, 70% a los artistas elegidos (en partes iguales) y 30% a la plataforma. El plan anual se reparte el día del pago; el dinero no se guarda.
- **Regalos** opcionales (mínimo 5.000 COP) solo dentro del círculo, sin comisión de Escena. No hay botón de propina ni números de Nequi o Daviplata en el perfil.
- Pagos en la web, nunca dentro de la app (para no depender de las tiendas).
- Pasarela de referencia: Wompi (2,65% + 700 COP + IVA por transacción).

## Normas y legal

- Libertad artística total. Prohibido: acoso, odio contra grupos, subir música ajena y cualquier contenido sexual con menores. Se permiten letras explícitas, no imágenes ni videos sexuales.
- Contenido explícito: no se borra; lleva etiqueta y confirmación de edad. En la app, aviso con enlace a la web. Bloqueado para menores.
- **Menores de 14 a 17 (Ley 1581 de 2012):** el registro pide nombre, contacto y parentesco del acudiente; la cuenta queda pendiente hasta que él autoriza desde un enlace (vence en 7 días); el acudiente puede revocar; se guarda prueba (fecha, hora, IP, datos, texto aceptado).
- Todos los usuarios marcan una casilla de autorización del tratamiento de datos. Ajustes incluye "Eliminar mi cuenta" y "Descargar mis datos".
- Pendiente: revisar el flujo de menores y la política de privacidad con un abogado antes del lanzamiento.

## Hoja de ruta

1. **Prototipo:** página de artista, temas tocadiscos y casete, enlaces a mano. Meta: 10 artistas comparten su página.
2. **Lanzamiento:** todo gratis; 30 a 50 fundadores; perfiles, feed, publicaciones, comentarios, historias y demos; búsqueda; playlists; moderación; flujo de menores; página "Muy pronto". Meta: 50 artistas y 5.000 visitas al mes.
3. **Comunidad:** notificaciones, temas desbloqueables, chat entre músicos, enlaces automáticos. Meta: los fans dicen que pagarían.
4. **Membresía:** círculos de fans, regalos, contenido exclusivo y app móvil.

**Orden de construcción (acordado el 19 de diciembre de 2026):** primero la página "Muy pronto", para recibir la lista de espera mientras se invita a los fundadores; después, el perfil del artista con el tocadiscos.

## Perfil del artista y reproductor (prototipo, decidido el 20 de diciembre de 2026)

- **Dirección del perfil:** `escena.co/nombre`. El nombre usa minúsculas, números y guiones (3 a 30 caracteres); la comparación no distingue mayúsculas y `escena.co/Nombre` redirige a `escena.co/nombre`.
- **Palabras reservadas:** ningún artista puede usar una ruta de la web, palabras como admin, soporte o escena, ni nombres que sirvan para suplantar a la plataforma (también con guiones o con números en lugar de letras, como "3scena"). La lista vive en `packages/tipos` y la usan la web y la API.
- **Artista de ejemplo:** mientras no haya permiso escrito de un artista real de Cúcuta, el prototipo muestra un artista ficticio marcado como "Artista de ejemplo", con audio generado por nosotros e ilustraciones abstractas. Se reemplaza en cuanto llegue ese permiso.
- **Tocadiscos realista por capas** (decidido el 20 de diciembre de 2026; reemplaza al SVG): base, plato, disco y brazo hechos con Gemini, recortados y convertidos a WebP. Un motor propio (`motor.ts`, con pruebas) calcula cada fotograma y solo se anima con `transform`. Las medidas viven en un manifiesto validado (`tema.json`) y se ajustan en `/diseno/calibrar` (solo en desarrollo). Rive queda para después.
  - El plato acelera y frena con inercia hasta 33⅓ rpm; la aguja va del borde al centro según el avance; al dar play el brazo se levanta, viaja y baja; en pausa se levanta y el plato sigue girando, y frena a los 2 minutos; al terminar la cola el brazo vuelve a su soporte.
  - **El sonido espera a la aguja** cuando el tocadiscos está a la vista, con un crujido suave al tocar el disco (respeta el volumen y el silencio). Si la animación no avisa en 4 segundos, suena igual. Con la pestaña oculta, el reproductor cerrado o "reducir movimiento", suena de inmediato.
  - **Un disco por lanzamiento** (decidido el 20 de diciembre de 2026). Es solo visual: el audio, la lista y los controles siguen yendo canción por canción, como en Spotify (cada canción es su propio archivo y se elige, se salta o se agrega a una playlist por separado).
    - La aguja avanza con el tiempo de todo el lado, no de cada canción. Entre canciones hay anillos lisos, calculados con la duración de cada una. La barra de progreso sigue mostrando la canción actual.
    - Elegir cualquier canción del mismo disco: el brazo se levanta, va a su anillo y baja (alrededor de 1 segundo). Si la siguiente canción de la cola es la pista que sigue en el disco, la aguja cruza el anillo sin levantarse y suena sin esperar.
    - Arrastrar el brazo hasta el anillo de otra canción es elegir esa canción desde ese punto.
    - Solo cambia el disco cuando la canción es de otro lanzamiento: sale en su funda con la portada y el siguiente entra desde la suya (unos 2 segundos). Si se pasan varias canciones seguidas, la animación se acelera y solo aterriza la última.
    - Sencillos en disco de 7 pulgadas a 45 rpm; EP y álbumes en 12 pulgadas a 33⅓. La etiqueta del disco lleva el título del lanzamiento y el artista.
  - **Lanzamientos en el catálogo:** el artista tiene lanzamientos (sencillo, EP o álbum) con fecha, portada y canciones en orden. Canciones por tipo, amplias para que entre lo publicado en otras plataformas: sencillo 1–3, EP 2–7, álbum 2–40. El artista de ejemplo tiene el EP "Entre ríos".
  - Con "reducir movimiento": nada gira ni se desliza; el disco nuevo aparece con un fundido de 150 ms.
  - **Contrato común de temas** (decidido el 20 de diciembre de 2026; detalle en `docs/temas-del-reproductor.md`): todos los temas reciben el mismo pedido del reproductor (soporte, lado, avance, modo y espera), lo siguen con su propio motor y avisan cuando el aparato está listo para sonar. El bucle de animación, "reducir movimiento" y los sonidos de efecto son comunes.
  - **Tema por artista** (decidido el 20 de diciembre de 2026): cada artista elige el tema de su reproductor (el de ejemplo, el tocadiscos). Quien escucha puede cambiarlo desde el encabezado del reproductor; su elección se guarda en su equipo y vale para todos los perfiles. Si elige el del artista, cada perfil vuelve a verse con el suyo.
  - **Casete** (decidido el 20 de diciembre de 2026): sencillos en casete corto; EP y álbumes en casete normal, y los álbumes con lado A y lado B (el corte cae entre las canciones que dejan los lados más parejos; el lado B suena con "auto-reverse").
    - La cinta corre a velocidad constante: el carrete vacío gira rápido y el lleno lento, y se invierten a lo largo del lado.
    - Contador mecánico de tres dígitos que cuenta las vueltas del carrete derecho, como en los aparatos reales (no avanza parejo con el tiempo); las cifras ruedan al pasar del 9 al 0.
    - Otra canción del mismo casete: se hunde la tecla de adelantar o retroceder, los carretes giran rápido, suena la cinta corriendo, se hunde "reproducir" y suena (menos de 1 segundo dentro de un lado).
    - Otro lanzamiento, como en una casetera real (unos 2 segundos): se hunde Expulsar, la puerta se inclina hacia adelante sobre su bisagra de abajo y el casete sale un poco con ella; sale el casete, entra el otro ya en el punto de su canción y la puerta se cierra. La puerta es una capa aparte recortada de `cuerpo.png`, y su lugar en el cuerpo queda como un hueco oscuro.
    - Las teclas se quedan hundidas; en pausa, "reproducir" y "pausa" juntas.
    - Medidores de aguja con la envolvente del volumen calculada de antemano (por el worker; en los datos de ejemplo, con `pnpm --filter @escena/web audio:ejemplo`). Cada canción trae `envolventeUrl`; el archivo se valida con `envolventeSchema` de `packages/tipos`.
    - Etiqueta escrita a mano (Caveat) con el título del lanzamiento y el artista.
    - **Casetera realista por capas** (20 de diciembre de 2026): cuerpo, casete, eje del carrete, tecla, cara y aguja del medidor, hechos con Gemini (versión 2 del cuerpo; la primera quedó en borradores) y convertidos a WebP con `pnpm capas:casete`. El código dibuja lo que se mueve: rollos de cinta, cifras del contador, acrílico de la puerta, íconos de las seis teclas (Expulsar, Retroceder, Reproducir, Adelantar, Detener, Pausa) y la etiqueta. Medidas en `temas/casete/tema.json`, ajustables en `/diseno/calibrar?tema=casete`.
  - **Para después:** voltear al lado B (hoy todo el lanzamiento va en un solo lado; en un álbum largo los anillos quedan más juntos), álbumes dobles y el agujero grande de los discos de 7 pulgadas. Cuando existan las playlists, la API debe enviar con cada canción los datos de su lanzamiento (id, tipo, portada y la duración de todas sus pistas) para dibujar el disco completo.
- **Fuera del prototipo** (necesitan cuentas, fase 2): Seguir, Favorito, Publicaciones y comentarios. No se muestran.
- **Probar en el celular:** en desarrollo, la web y la API aceptan la IP privada del computador en la red local (`HOSTS_DESARROLLO` y `ORIGENES_DESARROLLO`). En producción la API no arranca si `ORIGENES_DESARROLLO` tiene algún valor. Pasos en `docs/probar-en-el-celular.md`.

### Pendientes técnicos del prototipo

- [ ] **Recuperar las imágenes optimizadas cuando las fotos estén en R2.** Hoy se usa `<img>` simple porque `next/image` agrega `style="color:transparent"` y la CSP estricta bloquea los estilos en línea (las imágenes de ejemplo son SVG y no necesitan optimizarse). Con fotos reales en R2 hay que volver a tamaños y formatos optimizados (AVIF/WebP, `srcset`), sin estilos en línea: por ejemplo, con `getImageProps` de Next.js y un cargador para la CDN de R2, o con variantes generadas por el worker. Agregar el dominio de la CDN a `img-src` de la CSP.

## Lista de espera ("Muy pronto")

- Los correos se guardan en `apps/api` (NestJS, módulo `lista-espera`) con Drizzle: en desarrollo, en la base local; en producción, en Neon.
- **Solo mayores de 18 años** (decidido el 20 de diciembre de 2026): casilla "Tengo 18 años o más", sin marcar y obligatoria.
- Se guarda como prueba del consentimiento: correo, fecha y hora, IP, confirmación de edad, textos exactos de las dos casillas y su versión. La política de privacidad dice que se guarda la IP.
- Protección contra abuso: campo trampa invisible para bots y límite de **10 envíos por IP cada 15 minutos**, igual en desarrollo y en producción.
- El contador del límite por IP vive en Postgres (tabla `limites`), así que no se pierde al reiniciar.
- Si el correo ya está inscrito, se muestra la misma confirmación (no se revela quién está en la lista).
- **El enlace de baja nunca se muestra en la pantalla**, solo llega por correo. Como la confirmación es la misma aunque el correo ya esté inscrito, mostrarlo permitiría que cualquiera diera de baja a otra persona.
- Mientras no haya servicio de correo, la política de privacidad indica un correo de contacto para pedir la baja o el borrado de los datos.
- **Servicio de correo propuesto: Resend.** Al conectarlo, la inscripción pasa a tener doble confirmación: se envía un correo con un enlace (aleatorio, de un solo uso, guardado con hash y con vencimiento) y la persona solo entra a la lista al abrirlo. Ese mismo correo lleva el enlace de baja.

### Antes de publicar "Muy pronto"

La web no compila para producción sin el correo de contacto, y la API no arranca en producción con las piezas locales (base de datos y bandeja de correos). Además, falta:

- [ ] Correo de contacto real en `NEXT_PUBLIC_CORREO_CONTACTO`.
- [ ] Cuenta de Neon y conexión de producción (las tablas y migraciones ya existen).
- [x] Límite por IP en Postgres.
- [ ] `SECRETO_SESIONES` propio en Railway y servicio de correo (Resend).
- [ ] Revisión de la política de privacidad por un abogado; después, quitar el aviso de borrador de `/privacidad`.
- [ ] `TRUST_PROXY=1` y `WEB_ORIGIN` con el dominio real en Railway (la web reenvía `/api` con la IP tal como le llegó; con un número mayor se podría falsificar). Comprobarlo en el ambiente de prueba. La API no lleva dirección pública: solo red privada.
- [ ] `API_URL` y `ORIGEN_ARCHIVOS` en el servicio de la web, y `PORTADA=abierta` el día que se abra.

## Cuentas y menores (Hito 1, aprobado el 22 de diciembre de 2026)

- **Crear cuenta:** nombre de usuario, correo, contraseña (mínimo 8 caracteres), fecha de nacimiento y casilla sin marcar. Los nombres de usuario siguen las mismas reglas y palabras reservadas que los perfiles. La fecha de nacimiento no se puede editar después.
- Hay que confirmar el correo antes de entrar. Ninguna pantalla revela si un correo tiene cuenta. La sesión dura 14 días desde el último uso.
- **Google y Apple:** la base está preparada, pero sus botones no se muestran hasta que funcionen. Tampoco se muestran "Notificaciones" (Hito 2) ni "Solicitar cuenta de artista" (Hito 3).
- **En producción el registro nace cerrado** (`REGISTRO_ABIERTO`), y la portada sigue siendo "Muy pronto".
- **Menores de 14:** no se crea la cuenta ni se guarda nada.
- **De 14 a 17:** al acudiente se le contacta solo por correo, por ahora. Al abrir su enlace ve el nombre de usuario, el correo y la edad del menor. El enlace vence en 7 días; pedir otro o cambiar de acudiente anula el anterior.
- **Revocar:** al autorizar, el acudiente recibe un enlace para revocar que no vence mientras exista la cuenta, porque puede hacerlo "en cualquier momento". Al revocar se cierran las sesiones del menor.
- **Si el acudiente niega, revoca o no responde,** la cuenta queda sin uso y se borra a los 30 días. Quien niega o revoca recibe un enlace de 7 días por si fue un error.
- **Eliminar mi cuenta** pide la contraseña y borra todo de inmediato. Solo queda una prueba mínima: tipo de autorización, fecha, versión del texto y una huella irreconocible del correo (sin IP, nombre ni correo).
- **Moderación:** una cuenta de moderación no puede hacer nada especial hasta tener verificación en dos pasos (Hito 4).
- **Para el abogado:** el plazo de 30 días, la prueba mínima que se conserva, los datos del menor que ve el acudiente y la nueva versión de `/privacidad`.

## Escena para oyentes (Hito 2, aprobado el 25 de diciembre de 2026)

- **Un solo puerto:** el navegador solo habla con la web; `/api` se reenvía a la API (proxy de Next.js). También en producción, así la API no queda abierta a internet.
- **Navegación:** barra inferior (Inicio · Explorar · Mi colección) con buscar, campana y perfil arriba; menú lateral desde 1280 px. Sin sesión: Inicio, Explorar y Entrar.
- **Portada:** en producción sigue "Muy pronto" (variable `PORTADA`); la página también vive en `/muy-pronto`.
- **Seis artistas de ejemplo** de Norte de Santander, marcados como ejemplo, con avatar de iniciales y fotos sin personas hasta tener fotos reales.
- **Seguir o guardar sin cuenta** lleva a entrar y se completa al volver (se recuerda una hora, en el equipo).
- **Feed cronológico** solo de los seguidos. Búsqueda con "¿Quisiste decir…?"; las búsquedas recientes solo quedan en el equipo.
- **Menores de 14 a 17:** pueden comentar, solo con nombre de usuario. Sus playlists son siempre privadas. No se les muestra lo explícito.
- **Contenido explícito:** exige cuenta de adulto con el ajuste activado; si no, la API no entrega ni el audio, ni el texto, ni la foto.
- **Playlists:** nacen privadas. Las públicas muestran el nombre de usuario de quien las hizo y no se ofrecen a buscadores.
- **Calidad de audio:** alta (AAC) o sin pérdida (FLAC). Con "Solo con wifi", si el navegador no dice qué conexión hay, suena en calidad alta y Ajustes lo explica.
- **Límites:** 20 comentarios cada 10 minutos, 20 reportes por hora y 120 búsquedas por minuto.
- **Módulo nuevo de la API:** `coleccion` (guardadas y playlists).
- **Queda para el Hito 3:** crear publicaciones, contar escuchas ("Lo más escuchado") y que la calidad baje sola con mala conexión (necesita el worker). Las direcciones firmadas de R2 salen de `r2.cloudflarestorage.com`; servirlas desde un dominio propio con caché pide un Worker de Cloudflare.
- **Para el abogado, además de lo anterior:** que los menores comenten en público y la nueva versión de `/privacidad`.

## Piezas de producción (revisión de los hitos 1 y 2, 25 de diciembre de 2026)

- **Correos:** en producción pasan por una cola en la base (tabla `correos_pendientes`, contenido cifrado) y los envía Resend. Si el servicio falla, se reintenta durante 48 horas y se avisa a Sentry. Así el acudiente nunca pierde su enlace para revocar.
- **Base de datos:** Neon con la conexión directa (sin "-pooler") y cifrada; con otra, la API no arranca. La API usa el usuario `escena_api`, que lee y escribe pero no puede crear, cambiar ni borrar tablas; sus permisos los da `pnpm --filter @escena/api migrar`.
- **`/salud`** comprueba también la base, para que Railway no publique una versión que no sirve.
- **R2:** el bucket necesita una regla CORS que permita solo GET y PUT, y solo desde la web (PUT desde el Hito 3, para las subidas).
- **Variables:** cada aplicación tiene su `.env.example`; ya no hay uno en la raíz.

## Dos espacios separados: Escena (oyentes) y Escena Estudio (creadores) — decidido el 21 de diciembre de 2026

La experiencia de quien crea música (artista de cualquier género, productor, beatmaker, DJ, compositor, mezcla y máster) es **totalmente distinta** a la del oyente, y las dos no se mezclan. Es el mismo modelo de YouTube y YouTube Studio, o Spotify y Spotify for Artists.

**Escena (oyentes):** escuchar y conectar. Inicio con el feed de los que sigue, Explorar (artistas, canciones y la escena de su ciudad), Mi colección, playlists, notificaciones y ajustes. Estilo inmersivo.

**Escena Estudio (creadores):** trabajar. Navegación propia y un estilo más sobrio y denso de información (mismo sistema de diseño, menos degradados, más datos). Secciones:

- **Inicio del estudio:** resumen de la semana, tareas pendientes (créditos por confirmar, solicitudes de fecha, convocatorias que respondieron).
- **Mi música:** subir, lanzamientos, borradores, créditos.
- **Beats:** catálogo para buscar beats (filtros de BPM, tonalidad, género, ambiente) y el catálogo propio del productor.
- **Convocatorias:** "Busco voz", "Busco productor", "Busco banda", "Busco DJ".
- **Agenda:** fechas y solicitudes de contratación (sobre todo DJs).
- **Estadísticas** y **Editar perfil** (incluido el kit de prensa).
- Más adelante: mensajes entre creadores (fase 3).

**Reglas:**

- Una cuenta de creador entra por defecto a Escena Estudio. Puede pasar a **escuchar** como cualquier oyente con un cambio claro ("Ir a escuchar" / "Volver al estudio"), nunca las dos cosas en la misma pantalla.
- Un oyente no ve nada del estudio: ni catálogo de beats, ni convocatorias, ni estadísticas. Para entrar debe pedir una cuenta de creador (verificación del moderador).
- **El único punto de encuentro es lo público:** el perfil del creador, sus canciones, historias, publicaciones y fechas. Ahí el oyente sigue, reacciona, comenta y guarda; el creador responde y publica desde el estudio.
- El perfil público que ve un oyente muestra lo que le sirve a un oyente (música, producciones, historias, fechas, Seguir y el botón dinámico como Boletas o Contratar). El catálogo de beats y el kit de prensa completo se ven en el estudio; desde el perfil público solo hay un enlace "Para creadores y organizadores", que exige cuenta de creador.
- Las solicitudes de fecha ("Contratar") las puede enviar cualquier persona con sesión iniciada (organizadores, bares), y llegan a la Agenda del DJ en el estudio y a su correo.

## Escena Estudio (Hito 3, aprobado el 28 de diciembre de 2026)

- **Creadores solo desde los 18 años** en el lanzamiento: el acudiente solo autorizó una cuenta de oyente, y publicar música implica derechos de autor.
- **Verificación:** quien se registra con un **código de fundador válido queda verificado automáticamente**, porque lo invita Escena. Los demás esperan a que los verifique moderación. Se aprueba y se crean códigos en el panel de moderación, o con un comando en el computador.
- **Creador sin verificar:** prepara todo en borrador; su perfil y su música solo son públicos al verificarlo.
- **Al borrar una cuenta, sus mensajes desaparecen también para la otra persona.** Si una conversación fue reportada, se guarda una copia solo de lo reportado (para revisar con el abogado).
- **Publicaciones:** texto, foto, nota de voz y adelanto de canción. El video queda para después.
- **Mensajes:** 20 solicitudes nuevas al día, o 5 si la cuenta es nueva o no está verificada.
- **Cola de audio en Postgres**, también en producción, para no pagar Redis por ahora.
- **BPM y tonalidad sin Essentia:** su licencia (AGPL) puede obligar a publicar el código de Escena. El artista puede corregir los datos.
- **Fuera del hito:** convocatorias, autocompletar desde Spotify y compartir audio desde WhatsApp.

### Cómo quedó construido (28 de diciembre de 2026)

- **Verificar y crear códigos:** `pnpm creadores` en la carpeta del proyecto, con la API apagada (sin nada más, muestra los comandos). Los códigos tienen 12 caracteres, sirven una vez, vencen a los 60 días y se guardan con huella.
- **Escuchas:** cuentan a los 30 segundos de sonido real (o a la mitad, si la canción es corta). Las propias no cuentan. Solo se guarda la cuenta por día, nunca quién escuchó.
- **Beats:** la marca de voz suena a los 3 segundos y cada 20. Con enlace, "Licenciar" abre la tienda del productor; sin enlace, se le escribe por mensajes.
- **Sets:** solo para DJs. Escena aloja los que llevan música propia o con permiso; los demás son un enlace a Mixcloud, SoundCloud o YouTube.
- **Aceptar una fecha no es un contrato:** queda "por confirmar" y se publica cuando el creador la confirma.
- **Topes:** 10 GB y 150 archivos al día por creador, 300 beats, 30 publicaciones al día, 60 mensajes cada 10 minutos y 5 solicitudes de fecha al día por cuenta.
- **R2:** la regla CORS debe permitir **GET y PUT**, solo desde la web. PUT es para las subidas; cada permiso dura 1 hora y es para un solo archivo.
- **Worker:** otro servicio en Railway, con ffmpeg y el mismo `SECRETO_WORKER` de la API, por la red privada.
- **Formularios:** el navegador nunca los envía por su cuenta (`form-action 'none'` en la CSP). Antes, pulsar "Entrar" sin que la página terminara de cargar dejaba la contraseña en la dirección.
- **Para el abogado, además de lo anterior:** los textos de derechos de autor (música, sets y perfil de creador), la copia de las conversaciones reportadas y la nueva versión de `/privacidad`.

## Moderación (Hito 4, aprobado el 28 de diciembre de 2026)

- **Suspensiones:** 7 días, 30 días o indefinida. La música y el perfil se ocultan, no se borran. La persona puede entrar solo para ver el motivo, descargar sus datos o eliminar la cuenta.
- **Contenido sexual con menores:** se oculta con el primer reporte y solo administración lo ve y lo decide. Si se confirma, la prueba no se borra hasta definir el plazo con el abogado.
- **Apelaciones:** 15 días y una sola vez, desde un enlace del correo, aunque la cuenta esté suspendida. La revisa otra persona si la hay; si no, se permite y queda anotado.
- **Quién hace qué:** moderación atiende reportes, apelaciones y verificaciones. Administración, además, ve las solicitudes de menores, pone suspensiones indefinidas y nombra al equipo.
- **Conservación:** los casos cerrados y sus copias se borran a los 6 meses.
- **Nadie de moderación puede descargar ni guardar copias** de lo reportado fuera de lo que el sistema conserva como prueba.
- **Sin filtros automáticos ni inteligencia artificial:** todo lo decide una persona.

### Cómo quedó construido

- **Primera cuenta de administración:** `pnpm moderadores administrador correo`, con la API apagada. Las demás de moderación se nombran en el panel (`/moderacion`), con la contraseña de quien nombra.
- **Dos pasos obligatorios,** con una app de códigos y 10 códigos de respaldo. Para moderar hay que haber entrado en las últimas 12 horas.
- **Una cuenta de creador no puede moderar:** quien haga las dos cosas usa dos cuentas.
- **Ver una foto o escuchar un audio reportado** solo funciona dentro del panel, sin descarga, y queda anotado. No impide una foto a la pantalla. En el celular por la red local (`http://192…`) no abre, porque exige una conexión segura.
- **Derechos de autor:** el correo invita a responder si la obra es propia o hay permiso.
- **Reportes falsos:** si a una persona ya le descartaron reportes graves, los suyos dejan de ocultar solos.
- **Las medidas se guardan mientras exista la cuenta.** Quien borra su cuenta y crea otra empieza de cero: no guardamos datos para perseguirlo.
- **Registro de acciones:** la base rechaza cambiarlo o borrarlo. Las notas internas no deben llevar datos personales.
- **Para el abogado, además de lo anterior:** los 15 días, los 6 meses, cuánto conservar y a quién denunciar el contenido sexual con menores, y la nueva versión de `/privacidad`.

## Lanzamiento (Hito 5, aprobado el 28 de diciembre de 2026)

- **Un solo ambiente cerrado** que después se abre: lo que suben los fundadores se queda.
- **Registro solo con código de fundador.** El código se escribe al crear la cuenta (o viene en el enlace) y queda apartado para ella; se gasta al crear el perfil, que queda verificado. Si alguien escribió mal su correo, puede empezar otra vez con el mismo código mientras no haya confirmado el correo.
- **Solo mayores de 18 durante la prueba.** Si alguien menor lo intenta, no se guarda nada.
- **Versión de prueba:** mientras la portada sea "Muy pronto" se muestra el aviso con "Contar una falla", y los buscadores no indexan nada. Se guarda el texto, el usuario, la página, el navegador y el tamaño de la pantalla; 20 al día por persona. Las ve el equipo de moderación y se borran 6 meses después de resolverlas.
- **Los perfiles y las canciones se abren con el enlace** aunque Escena esté cerrada.
- **La base duerme** cuando nadie usa Escena. Las limpiezas corren cada 6 horas, a horas fijas.
- **Copia de seguridad diaria,** cifrada, 14 días, en otro bucket. No incluye la música. Guía: `docs/copias-de-seguridad.md`.
- **Términos de uso:** todo preparado para cuando llegue el texto del abogado. Mientras tanto la página no existe.
- **Railway sin `railway.json`,** porque deja de leerlo el 1 de enero de 2027. Guía: `docs/desplegar.md`.

## Costos estimados

- **Cifras actualizadas en `docs/hito-5.md`** (7 a 10 USD al mes durante la prueba). Las de abajo son las primeras.
- Lanzamiento (50 artistas, 10.000 escuchas al mes): unos 6 USD al mes (~21.000 COP): Railway Hobby 5 USD, Neon gratis, R2 casi gratis (sin costo de salida), dominio .com ~10 USD al año.
- Crecimiento (500 artistas, 100.000 escuchas al mes): unos 35 USD al mes (~124.000 COP).
- App (fase 4): cuenta de Apple 99 USD al año y Google Play 25 USD una vez.
