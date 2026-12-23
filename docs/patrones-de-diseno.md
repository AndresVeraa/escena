# Patrones de diseño tomados de Spotify, Apple Music, YouTube Music y SoundCloud

Análisis del 22 de diciembre de 2026. La gente ya sabe usar estas apps: si Escena se maneja igual, se entiende al instante. Se toman **patrones de interacción y de composición**, que no tienen dueño. **No se copian** logos, íconos exactos, colores de marca (verde de Spotify, naranja de SoundCloud, rojo de YouTube), nombres de funciones propias ni textos.

## 1. Por qué hoy se ve "de IA" (diagnóstico)

1. **Portadas abstractas y degradados genéricos.** Las apps de música se ven bien porque la fotografía y las portadas reales llenan la pantalla. Sin ellas, todo parece plantilla.
2. **Cajas con borde en todo.** Tarjetas con borde alrededor de cada fila, cada sección y cada botón. Spotify y Apple casi no usan bordes: separan con espacio, tamaño de letra y fondo.
3. **Jerarquía plana.** Todo el texto se parece en tamaño. En estas apps el nombre del artista o de la canción es enorme y lo demás es pequeño y tenue.
4. **Todo centrado y simétrico,** con el mismo espacio entre todo.
5. **Animaciones de "aparecer"** en vez de movimientos con física: en estas apps las cosas se estiran, se encogen y viajan de un lugar a otro (la portada vuela del mini reproductor al reproductor grande).

## 2. Reproductor grande ("Sonando ahora")

| Patrón | De dónde | Cómo se usa en Escena |
| --- | --- | --- |
| La portada manda: el fondo entero toma los colores de la portada y se mueve muy lento | Apple Music | Fondo con un degradado de los colores de la portada del lanzamiento (ya extraemos el degradado), **sin desenfoque** (la regla de CLAUDE.md deja el blur solo para las barras) y con movimiento lento; quieto con "reducir movimiento". El texto encima siempre con velo para 4,5:1. |
| La portada se encoge un poco al pausar y crece al reproducir, con resorte | Apple Music | El tocadiscos o el casete hacen lo mismo: al pausar, el aparato se aleja un poco (escala 0,94) y vuelve al reproducir. |
| Pocos elementos: título grande a la izquierda, artista debajo, guardar a la derecha, barra fina, controles grandes | Apple Music, Spotify | Igual. Título 24–28 px en negrita, artista 16–18 px tenue, corazón a la derecha. |
| Barra de progreso fina que se engrosa al tocarla o arrastrarla | Apple Music | Barra de 4 px que pasa a 8 px mientras se arrastra, con el tiempo grande. |
| Debajo del reproductor se puede seguir deslizando: tarjetas de letra, "sobre el artista", créditos | Spotify | **Aquí brilla Escena:** al deslizar hacia arriba aparecen, en tarjetas sin borde: **La historia de la canción**, **Letra**, **Créditos** (con foto y enlace a cada perfil), **Próxima fecha** y **Sobre el artista**. Spotify está probando mostrar las conexiones creativas de cada canción; Escena lo tiene desde el inicio con los créditos confirmados. |
| Letra sincronizada, la línea actual resaltada; tocar una línea salta a ese momento | Apple Music, Spotify | Cuando el artista suba la letra con tiempos (fase 2). |
| Pestañas dentro del reproductor: A continuación · Letra · Relacionado | YouTube Music | En computador, panel derecho con "A continuación" y "Letra"; en celular, dentro del deslizable de abajo. |
| Bajar el reproductor con un deslizón hacia abajo o con la flecha | Todas | Igual, siempre con el botón "Cerrar" equivalente. |
| **Lo propio de Escena:** el aparato (tocadiscos, casete…) ocupa el lugar de la portada | — | La portada vive en la funda del disco y en la etiqueta del casete. Un botón "Portada / Aparato" permite ver solo la portada grande, estilo Apple, para quien lo prefiera. |

## 3. Mini reproductor y navegación

| Patrón | De dónde | En Escena |
| --- | --- | --- |
| Barra del mini reproductor pegada encima de la barra de pestañas, con la línea de progreso en su borde inferior | Spotify | Igual (72 px), con la portada pequeña, título, artista, botón de pausa y la línea de progreso fina abajo. Su fondo toma un tono oscuro de la portada. |
| Deslizar el mini reproductor a izquierda o derecha cambia de canción | Spotify | Igual, con botones equivalentes para quien no desliza. |
| Tocar o deslizar hacia arriba abre el reproductor grande; la portada viaja y crece en una sola animación | Spotify, Apple Music | Transición de elemento compartido (la portada del mini reproductor se convierte en el aparato o la portada grande), 350 ms con resorte; fundido con "reducir movimiento". |
| Barra inferior de 4 o 5 pestañas con ícono relleno en la activa | Todas | Oyentes: Inicio · Explorar · Mi colección · Perfil. Estudio: la del grupo 10. |
| En computador: menú lateral a la izquierda, contenido al centro, panel de "Sonando ahora" a la derecha que se puede cerrar | Spotify | Igual en computador (≥ 1280 px). |

## 4. Perfil del artista

| Patrón | De dónde | En Escena |
| --- | --- | --- |
| Foto grande de borde a borde arriba, con el nombre enorme encima abajo a la izquierda | Spotify, Apple Music | Foto del artista a sangre (no en una caja con borde), nombre de 40–56 px en celular y 72–96 px en computador, con velo. |
| Al deslizar, la foto se encoge y el nombre pasa a la barra superior; el botón de reproducir queda fijo | Spotify | Igual: encabezado que se colapsa, botón amarillo de "Escuchar" que queda flotando. |
| Fila de acciones: botón grande de reproducir, Seguir, aleatorio, menú | Spotify | Escuchar (círculo amarillo grande), Seguir, botón dinámico (Boletas / Contratar / Merch / Compartir) y ⋯. |
| "Populares": lista numerada de 5 canciones, sin cajas, con "Ver más" | Spotify | "Lo más escuchado": 5 filas sin borde, número, portada pequeña, título, escuchas. |
| Selección destacada del artista (una canción, lanzamiento o fecha fijada) | Spotify | "Lo nuevo" o lo que el artista fije arriba: su último lanzamiento, una historia o su próxima fecha. |
| Discografía en carrusel horizontal con filtros Álbumes · Sencillos y EP | Spotify, Apple Music | Igual, con portadas grandes y el año. |
| Toda la página toma el color de la portada | Apple Music | El fondo del perfil toma los colores de la foto o del último lanzamiento (ya está en el estilo inmersivo). |
| Pestañas: Todo · Populares · Canciones · Álbumes · Playlists | SoundCloud | Para el oyente, sin pestañas en celular: una sola página que se desliza (como Spotify), con secciones. Pestañas solo en el estudio y en perfiles de productor y DJ. |
| "Sobre el artista": tarjeta con foto, bio corta y estadísticas | Spotify | Igual, más la ciudad y los enlaces a plataformas. |

## 5. Listas y descubrimiento

- **Filas de carrusel con título a la izquierda y "Ver todo" a la derecha** (todas): "Nuevo en Cúcuta", "Artistas que sigues publicaron", "Para ti por tu ciudad".
- **Filas de canción sin borde:** portada 48 px, título, artista, y ⋯ a la derecha; la que suena resalta el título en amarillo con un ecualizador animado pequeño (Spotify usa su color de marca; Escena, su amarillo).
- **Mantener presionado o ⋯ abre una hoja** con: Agregar a playlist, Ver historia, Ver créditos, Compartir, Ir al artista.
- **Esqueletos de carga** grises con brillo suave en vez de círculos girando.
- **Forma de onda que se toca para saltar** (SoundCloud): en beats y sets de DJ. A futuro, **comentarios en un segundo exacto de la canción** sobre la forma de onda (SoundCloud), muy de red social: el fan comenta "este solo 🔥" en el minuto 2:14.

## 6. Reglas visuales para dejar de verse "de IA"

1. **Portadas y fotos reales siempre.** En datos de prueba, fotos de los artistas reales de la prueba (con permiso), nunca ilustraciones abstractas.
2. **Quitar bordes:** filas y secciones sin caja; las tarjetas solo para cosas que se tocan como un todo (un lanzamiento, una fecha). Separar con espacio (24–32 px entre secciones).
3. **Escala tipográfica marcada:** 12 · 14 · 16 · 20 · 28 · 40 · 56 (+72/96 en computador para nombres). Títulos en Space Grotesk 700 con espaciado de letras levemente negativo.
4. **Alinear a la izquierda** casi todo; centrar solo el reproductor grande y las confirmaciones.
5. **Íconos de un solo juego,** contorno en reposo y relleno en la pestaña activa.
6. **Movimiento con resorte** (no lineal) y transiciones de elemento compartido; nada que solo "aparezca". Se hace con un resorte propio (lib/resorte.ts) que mueve solo transform desde JavaScript, para no chocar con la CSP.
7. **Un solo color de acción** (amarillo) y nada más brillante en pantalla.

## 7. Lo que no se toma

Logos, íconos exactos, colores de marca, el nombre de funciones propias (por ejemplo, el video corto en bucle de Spotify tiene nombre propio: en Escena sería un "video de portada" del artista, fase 3), textos de esas apps, ni la disposición idéntica de una pantalla completa de ninguna de ellas.
