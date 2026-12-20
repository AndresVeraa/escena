# Correcciones que se aplican al programar

Detalles que no se le piden a Gemini para no gastar intentos. Se resuelven directamente en el código.

## Generales
- **Logo:** un solo archivo SVG, el del sistema de diseño v1 (figura geométrica roja, amarilla y negra). Las imágenes muestran variaciones; se ignoran. Redibujado en `apps/web/src/componentes/ui/Logo.tsx`. **En fondos oscuros, las dos piezas negras van en blanco cálido `#FAF8F5` (versión B); en fondos claros, en negro `#121212` (versión A).** Aprobado el 19 de diciembre de 2026.
- **Textos deformados** de las imágenes (corchetes en pestañas, palabras raras): se usan los textos de las especificaciones escritas.
- **Datos de ejemplo** que cambian entre imágenes (foto o género de Camilo Ríos): sin importancia.

## Grupo 1
- **Tocadiscos:** el control deslizante del costado es adorno fijo, sin función ni apariencia de botón.
- **Barra del reproductor en escritorio:** el tiempo se muestra una sola vez; la píldora "Tema: Tocadiscos" va dentro de la barra, no flotando.

## Grupo 2
- **Selector "Parentesco"** (datos del acudiente): empieza vacío, con el texto "Selecciona una opción", y las opciones Madre, Padre, Tutor legal, Otro acudiente.
- **Página de autorización del acudiente:**
  - Debe decir qué cuenta está autorizando: nombre de usuario y correo del menor.
  - La casilla "Certifico que soy el padre, madre o tutor…" empieza **sin marcar**; el botón "Autorizo" queda deshabilitado hasta marcarla.
  - Sin botón "Volver": el acudiente llega desde un enlace.
  - Cambiar "sin rastreos invasivos" por algo concreto y verdadero: "Usamos estadísticas de uso para mejorar la app. No vendemos datos ni mostramos anuncios."
  - Cambiar "Escena garantiza un entorno seguro" por "Escena aplica estas protecciones para menores de 14 a 17 años".
  - Guardar como prueba: fecha, hora, IP, nombre y contacto del acudiente y el texto exacto que aceptó.
- **Legal:** confirmar el flujo de menores y la política de privacidad con un abogado antes del lanzamiento.

## Estilo inmersivo: perfil del artista
- **Escritorio:** en el menú superior debe estar activo "Inicio" o ninguno, no "Explorar", cuando se ve un perfil.
- **Escritorio:** "14,2k oyentes" no es una métrica de Escena; mostrar "seguidores".
- **Escritorio:** en la tarjeta "Escucha en:", "SoundCloud" se corta; los enlaces pasan a dos filas si no caben.
- **Íconos de plataformas:** blanco monocromo en todas las pantallas (en el perfil móvil ya están así).

## Estilo inmersivo: reproductores
- **Encabezado igual en todos los temas:** solo cambia la piel del reproductor. Se usa el del casete: "Cerrar" a la izquierda, "Reproduciendo desde · artista" al centro y el selector de tema a la derecha, en una sola fila.
- **Fila inferior** (Ver historia, Favorito, Compartir): mismo texto en todos los temas ("Ver historia", con h minúscula).
- **Etiqueta del vinilo:** usa el nombre de la canción y del artista; nada de textos inventados.

## Estilo inmersivo: canción y publicación
- **Íconos de plataformas:** la página de canción los muestra a color; se usan en blanco monocromo, como en el perfil.
- **Barra superior igual en todas las pantallas internas:** "Volver" a la izquierda, título al centro y "Compartir" a la derecha, sin recuadros (como en la publicación). La página de canción los muestra con recuadro.

## Estilo inmersivo: inicio para visitantes, registro y menores
Gemini perdió en esta ronda varias cosas ya aprobadas. En el código se mantiene lo aprobado:

- **Textos del inicio:** "sin anuncios, y tu feed sin algoritmos" (no "sin algoritmos" a secas: Explorar sí recomienda). Quitar "Apoya directamente a quienes crean" mientras no haya pagos (lanzamiento).
- **Barra inferior para visitantes (móvil):** solo Inicio, Explorar y Entrar. "Fechas" no es una sección de la navegación.
- **Escritorio:** "Cómo funciona" y "Para artistas" son secciones de la misma página de inicio (anclas), no pantallas nuevas.
- **Registro:**
  - Vuelven los botones "Continuar con Google" y "Continuar con Apple", y las pestañas Crear cuenta / Iniciar sesión.
  - En lugar de "Nombre completo", **nombre de usuario** (pedir solo los datos necesarios).
  - La casilla de tratamiento de datos empieza **sin marcar**.
  - Vuelve el enlace "¿Eres artista? Únete como artista fundador".
- **Datos del acudiente:** vuelve el campo **Parentesco** (sirve de prueba) y se acepta correo o celular.
- **Vencimiento del enlace del acudiente:** 7 días, en todas las pantallas.
- **Autorización del acudiente:**
  - Se mantiene: nombre y edad del menor, sin botón Volver, texto de confirmación antes de autorizar.
  - "Filtrado automático de letras y audio" no es cierto: el artista marca su contenido como explícito y ese contenido no se le muestra al menor. Decir eso.
  - "Sin mensajes directos de desconocidos" → "Sin mensajes privados con artistas".
  - "Cumplimiento Ley 1581" → "Tratamos sus datos según la Ley 1581 de 2012" (no afirmar cumplimiento sin revisión de un abogado).
  - "Puedes revocar el acceso en cualquier momento" exige construir esa función: enlace en el correo de confirmación para revocar la autorización.
  - "Perfil privado por defecto" para menores: nueva protección, pendiente de confirmar.
- **Logo:** esta pantalla vuelve a mostrar otro logo; se usa el único SVG oficial.

## Grupo 3 (estilo inmersivo)
- **Explorar (móvil):** "Cidade" → "Ciudad". Todos los botones "Escuchar" de la lista con el mismo estilo (secundario); el amarillo queda solo para la acción principal de cada pantalla.
- **Mi colección:** la insignia del fan dice "Fan fundador", no "Miembro fundador" (miembro suena a la membresía de la fase 4). Quitar la sección repetida "Artistas que sigo" debajo de las canciones: ya es una pestaña. El encabezado dice "Mi perfil".
- **Privacidad del fan:** para menores, perfil privado por defecto (nombre de usuario en lugar de nombre real, sin ciudad visible).
- **Ajustes:**
  - "Cambiar a cuenta de artista" → "Solicitar cuenta de artista" (lleva al registro de artista, donde confirma que es independiente).
  - "Mostrar contenido explícito": oculto o bloqueado para menores de 18.
  - Agregar **"Eliminar mi cuenta"** (derecho de supresión de la Ley 1581 y requisito de Apple para apps con registro) y **"Descargar mis datos"**.
  - La versión ("v1.2.0") sale del número real de la app.

## Grupo 4: estudio del artista
- **Registro de artista:**
  - Ciudad y género principal como selectores (la misma lista que usan los filtros de Explorar), no texto libre.
  - En el lanzamiento, campo "Código de invitación" para los artistas fundadores.
- **Inicio del artista:** quitar "Sin anuncios, y tu feed sin algoritmos" del resumen de la semana (es el lema del feed, no de las estadísticas). Debajo del resumen va el feed de los artistas que sigue.
- **Color de variación positiva** (+18%): token nuevo `--success: #4ADE80` (contraste 9,4:1 sobre las tarjetas).
- **Editar perfil:** faltan campos que el artista sí necesita, se construyen con los mismos componentes:
  - foto de perfil, nombre artístico, biografía, ciudad y géneros;
  - enlaces a sus plataformas;
  - el **botón dinámico** junto a Seguir: Boletas (con enlace), Merch, Contratar o Compartir;
  - colores extraídos de la portada, con opción de elegirlos a mano. Quitar "Armonizado con tu música".
- **Crear publicación:**
  - Al elegir "Solo mi círculo" en el lanzamiento, aviso: "Gratis durante el lanzamiento: todos podrán verla por ahora".
  - Interruptor "Contenido explícito (+18)", igual que al subir canción.
- **Subir canción:**
  - Formatos: WAV, FLAC, AIFF o MP3 (se recomienda sin pérdida).
  - Casilla obligatoria, sin marcar: "Confirmo que soy dueño de los derechos de esta canción".
  - Bajo el enlace de Spotify: "Lo usamos para encontrar tu canción en las demás plataformas".
- **Mensajes:** sin mensajes privados en el lanzamiento; en la fase 3, solo entre artistas; en la fase 4, también miembros del círculo mayores de 18 hacia el artista que apoyan. Cada conversación tiene "Bloquear" y "Reportar". Los lugares (teatros) no son un tipo de cuenta; quitar del ejemplo.

## Grupo 6: administración
- **Moderación:**
  - Acción extra para "Contenido explícito sin marcar": **"Marcar como explícito"** (sin ocultar ni sancionar).
  - Los reportes de **derechos de autor** tienen su propio flujo: retirar el contenido, avisar a quien lo subió con el motivo y permitirle responder.
  - Toda suspensión pide un motivo y se le notifica al usuario, con la opción de apelar.
  - **Registro de acciones:** quién hizo qué y cuándo (moderador, caso, acción, nota interna).
  - Mostrar solo el nombre de usuario de la persona reportada; el nombre real, solo si hace falta.
- **Verificar artistas:** botón "Ver solicitud" con el detalle (enlaces abiertos, una canción para escuchar y las confirmaciones de independencia y derechos) antes de aprobar.
- **Solicitudes de menores:** pantalla de solo consulta: lista de solicitudes pendientes y vencidas con la opción de reenviar el enlace al acudiente. El administrador no aprueba cuentas de menores: eso solo lo hace el acudiente.
- **Datos de ejemplo** inconsistentes entre tarjetas (usuarios, artistas): se ignoran.

## Partes que faltaban: playlists, búsqueda, calidad, Spotify, "Muy pronto"
- **Búsqueda:** "¿Quisiste decir…?" solo aparece cuando hay pocos o ningún resultado (con "Camlo", sí; con "Camilo", no). Usar siempre la palabra "Playlist", no "Lista". Por ahora no hay playlists hechas por Escena ("Esenciales de Medellín"): solo las de los fans.
- **Calidad de audio:**
  - Es una sola elección, no dos interruptores: "Calidad alta" o "Sin pérdida (Hi-Fi)". Debajo de "Sin pérdida", la opción "Solo con wifi".
  - Cambiar "La música en Escena se transmite en su calidad original" por: "La misma calidad para todas las cuentas, sin costo. El audio sin pérdida está disponible en las canciones que el artista subió en WAV o FLAC."
  - Token nuevo para la insignia "Sin pérdida": `--hifi: #7DD3FC` con texto `#0B0D10`.
- **Perfil autocompletado desde Spotify:**
  - Quitar "Perfil de Spotify verificado": pegar un enlace no prueba que la persona sea ese artista. La verificación la hace un moderador (pantalla "Verificar artistas"). Decir "Datos encontrados en Spotify".
  - Spotify no da la ciudad ni las redes sociales: la ciudad queda vacía para que el artista la elija, y los enlaces son los de plataformas de música (Spotify, YouTube Music, Apple Music, SoundCloud…) encontrados con Odesli. Instagram lo agrega el artista a mano.
- **Playlists:** la insignia del fan sigue diciendo "Miembro fundador"; es "Fan fundador".
