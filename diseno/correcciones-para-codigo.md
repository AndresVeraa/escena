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

## Grupo 9 · Productores, DJs, créditos y subida rápida (capturas 40 a 54)

Generales:
- **Un solo logo.** En 45, 48 y 50 Gemini dibujó otros logos (nudo rojo, cruz, nota musical): usar siempre el componente Logo aprobado.
- **Quitar los rótulos de numeración** que Gemini puso dentro de las pantallas ("45 · Confirmar crédito", "51 · Convocatorias (Fase 3)", "47 · …").
- **Todo en español.** En 48 aparecen "Release Cover", "Release Título", "Release Typo", "Créditos General" y "Casilla de Derechos (UNCHECKED)": usar "Portada", "Título del lanzamiento", "Tipo", "Créditos generales" y solo el texto de la casilla.
- Las fotos de personas de los mockups son de ejemplo: en el código, fotos reales subidas por cada usuario o un avatar con iniciales.
- Ciudades de ejemplo (Cali, Medellín): en datos de prueba usar Cúcuta y Norte de Santander.

Por pantalla:
- **40 Elegir roles:** falta la opción **DJ** ("Mezclo en vivo y en fiestas"). Las tarjetas son casillas: el estado marcado no puede depender solo del color amarillo (mantener el ✓).
- **41 Perfil de productor:** en la barra inferior debe estar activa la pestaña de donde se llegó (Explorar), no "Mi perfil", porque es el perfil de otra persona.
- **43 Catálogo de beats:** quitar el rótulo "Reproductor de beat" del encabezado. "Reportar" en color neutro (no es una acción destructiva); el coral queda para reacciones y quitar.
- **44 Créditos:** el crédito pendiente usa el texto secundario #B5B0A8 (no un gris más tenue) para cumplir 4,5:1, con la etiqueta "Pendiente de confirmar".
- **46 Subida paso 1:** límite por archivo de 200 MB queda como valor inicial configurable.
- **47 Subida paso 2:** los chips de tipo van sin cantidades ("Sencillo", "EP", "Álbum"): los límites son flexibles (sencillo 1–3, EP 2–7, álbum 2–40). Si se subieron 3 archivos, proponer EP, no Sencillo. "Publicar ahora" desactivado hasta marcar la casilla de derechos, con el texto que explica qué falta.
- **48 Subida de EP (escritorio):** el estado "Subiendo" no usa azul: usar color neutro o el amarillo de acción; "Lista" en verde #4ADE80 está bien.
- **49 Subir beat:** cambiar "No se puede descargar sin licencia" por "Nadie puede descargarla desde Escena": Escena no vende licencias ni habilita descargas.
- **50 ¡Publicada!:** bien. Logo correcto en la barra.
- **51 Convocatorias:** usar la versión con "Busco DJ". **No reemplazar Explorar en la barra inferior:** las convocatorias se entran desde Explorar (sección "Convocatorias en tu ciudad") o desde el inicio de los creadores.
- **52 Perfil de DJ:** bien; la pestaña Fechas va primero en perfiles con rol DJ.
- **53 Kit de prensa:** el rider técnico es texto libre del DJ (puede nombrar equipos de marcas; es contenido del usuario, no diseño de Escena). "Solicitar fecha" **no es un chat**: la solicitud llega al correo de contacto del DJ (Escena la reenvía), exige sesión iniciada, tiene límite de envíos y botón de reportar. Las fotos de prensa descargables son solo las que el DJ marca como descargables.
- **54 Set con música propia:** bien. Mostrar la etiqueta "Set con música propia" solo si todo el tracklist es del DJ o tiene permisos confirmados; si no, el set solo puede ser un enlace externo.

### Grupo 9 · versiones de computador (42, 43b, 51b, 52b, 53b, 54b)

- **Logo:** en las seis pantallas Gemini volvió a dibujar logos distintos. Usar siempre el componente Logo aprobado.
- **42 Perfil de productor:** la pestaña activa de la barra superior debe ser Explorar, no "Mi perfil" (es el perfil de otra persona). Corregir "Beatsmker" → "Beatmaker". La tabla de beats y la columna lateral están bien.
- **43b Catálogo de beats:** bien. Filtros a la izquierda con deslizador de BPM y tarjetas en cuadrícula de 3; en 768 px, filtros en un botón "Filtros" que abre un panel y cuadrícula de 2.
- **51b Convocatorias:** bien; conserva Explorar activo.
- **52b Perfil de DJ:** hay dos botones "Contratar" (encabezado y columna lateral): dejar solo el del encabezado. Cambiar el chip "Electronic" por "Electrónica".
- **53b Solicitar fecha:** usar **solo el diálogo** como referencia; el fondo tiene texto sin sentido ("Rider tecoramento", "Picking cast", "Contributors"…). El kit de prensa de fondo se arma como en la 53 móvil, en dos columnas.
- **54b Set del DJ:** cambiar "HD 320kbps" por la insignia de calidad de Escena ("Calidad alta" o "Sin pérdida", según el archivo): Escena no usa MP3 de 320. Los botones de anterior y siguiente saltan entre las marcas del set. Bien la forma de onda con los nombres de cada canción.

## Responsivo (todas las pantallas, todos los grupos)

Toda la aplicación debe funcionar en celular, tableta y computador. Cuando un mockup existe solo en móvil, se adapta así:
- **375 px (móvil):** una columna, barra inferior de navegación de 64 px, hojas inferiores para menús y formularios cortos.
- **768 px (tableta):** dos columnas donde haya listas con detalle (por ejemplo, convocatorias en cuadrícula de 2), navegación inferior o lateral compacta.
- **1280 px (computador):** barra superior con navegación, contenido centrado con ancho máximo (~1200 px), columna lateral en perfiles (como en 02 y 42), listas de beats y fechas en tabla o cuadrícula, y los flujos cortos (confirmar crédito, ¡Publicada!, solicitar fecha) como tarjetas o diálogos centrados de máximo ~560 px, no a pantalla completa.
- Las hojas inferiores del móvil se convierten en diálogos centrados en computador.
- Probar cada pantalla en 375, 768 y 1280 px, con teclado y con "reducir movimiento".

## Cambio de estructura (21 de diciembre de 2026): oyentes y creadores separados

Ver "Dos espacios separados" en docs/decisiones.md. Consecuencias en los mockups:
- **Catálogo de beats (43, 43b) y Convocatorias (51, 51b)** no van en Explorar del oyente: van en la navegación de **Escena Estudio** (Beats y Convocatorias).
- **Subida (46 a 50), elegir roles (40), confirmar crédito (45) y kit de prensa (53)** son pantallas del estudio.
- **Perfil de productor (41, 42) y de DJ (52, 52b):** son la vista pública. Para el oyente, la pestaña Beats se reemplaza por Producciones y Música; el kit de prensa completo y los beats quedan detrás de "Para creadores y organizadores".
- Las pantallas del estudio de los grupos anteriores (20 a 28) se integran a esta misma navegación.
- Falta diseñar la **navegación del estudio** (celular y computador) y el **cambio entre estudio y escuchar**: pedirlo a Gemini como grupo 10.

## Grupo 10 · Escena Estudio

### 55 / 55b Inicio del estudio y navegación (celular y computador)
- Muy bien logrado el estilo de trabajo: sobrio, tarjetas de datos y lista de pendientes con su acción. Sirve también como referencia de la navegación (56).
- **Logo:** de nuevo distinto en cada pantalla; usar el oficial con la píldora "Estudio" al lado.
- Corregir erratas: "Enlaces extemos" → "Enlaces externos"; "Nueva soliicitud" → "Nueva solicitud".
- El cambio de espacio se llama igual en todas partes: **"Ir a escuchar"** (en el estudio) y **"Volver al estudio"** (en la parte de oyente). En el menú lateral de computador, cambiar "Volver a Escena (oyente)" por "Ir a escuchar", y agregar "Ajustes" al final del menú.
- Celular: el botón grande "Subir música" del inicio y el botón central "Subir" de la barra hacen lo mismo; se dejan los dos (el del inicio es el atajo principal). El punto amarillo de la barra inferior solo indica pendientes, no la pestaña activa: la pestaña activa se marca con el ícono relleno y el texto en blanco.
- Los porcentajes en verde usan #4ADE80; si bajan, se muestran en texto secundario con "−", nunca en rojo (no alarmar).
- Las cifras del resumen se anuncian a lectores de pantalla con su etiqueta ("14.280 escuchas, 12 % más que la semana anterior").

### 57 Cambiar entre estudio y escuchar (computador)
- Tomar **solo los dos menús** como referencia: el fondo tiene texto sin sentido ("Espacio del móor clear…", "Laseogido de 800 por mese", "Totori Honay", "Plus Jakarta Senra", "Playlists dedacados"…).
- Menú en el estudio: nombre, usuario y roles; "Ir a escuchar" destacado; Ver mi perfil público; Ajustes del estudio; Ayuda; Cerrar sesión.
- Menú en la parte de oyente: "Volver al estudio" destacado; Mi colección (no "Mi biblioteca"); Ajustes de cuenta; Ayuda; Cerrar sesión. La navegación del oyente es Inicio · Explorar · Mi colección (no "Biblioteca").
- "Cerrar sesión" en color neutro, no coral.
- En celular (no hay mockup): el mismo menú como hoja inferior al tocar la foto de perfil. Al cambiar de espacio, fundido de 200 ms (150 ms con reducir movimiento) y la pantalla de llegada anuncia "Estás en Escena Estudio" o "Estás escuchando" a lectores de pantalla.

### 58 / 58b Mi música
- Muy bien. Los beats aparecen aquí con el filtro de Tipo, y también en la sección Beats.
- El estado "Programado" no usa azul: amarillo de acción en contorno o neutro (mismo criterio que "Subiendo" en la 48). "Publicado" en verde #4ADE80 y "Borrador" en amarillo, siempre con ícono además del color.
- Fechas de ejemplo de 2023 y 2024: en datos de prueba usar fechas recientes.

### 59 / 59b Agenda
- Muy bien el calendario con la lista de solicitudes al lado.
- Quitar los rótulos "59 · Agenda (móvil)".
- El botón secundario se llama **"Responder por correo"** también en celular (no "Responder"): no hay chat dentro de Escena.
- **"Aceptar" no es un contrato:** crea la fecha en el calendario como "Por confirmar", le avisa al organizador por correo y la fecha solo se publica en el perfil cuando el DJ la marca como confirmada. Explicarlo en una línea bajo los botones.
- En el calendario del celular, los días con fecha no se marcan solo con el punto amarillo: el número va en negrita y el lector de pantalla dice "12 de enero, 1 fecha: Club Industrial".

### 60 Perfil visto por un oyente y por otro creador
- Excelente para explicar la separación; es la referencia de qué ve cada uno.
- **Vista de oyente:** quitar el botón de mensaje junto a "Seguir" (no hay mensajes privados en el lanzamiento). Corregir "Historias em Fechas" (debe ser dos secciones: Historias y Fechas) y "Producciones & Música" → "Producciones y música".
- **Vista de creador u organizador:** corregir "Cálldo" → "Cálido". "Solicitar fecha" solo aparece si el perfil tiene rol DJ o artista que toca en vivo; para un productor sin fechas, no se muestra.
