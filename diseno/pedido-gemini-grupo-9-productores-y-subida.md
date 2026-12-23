# Pedido para Gemini · Grupo 9: productores, DJs, créditos y subida rápida

Cómo usarlo: si es una conversación nueva de Gemini, adjunta primero `docs/Contexto Escena para diseno UX.md` y `diseno/tokens-de-diseno.md`, y la imagen `diseno/capturas/00-sistema-de-diseno-v2.webp`. Luego pega el bloque "Mensaje para Gemini". Pide las imágenes de a 2 o 3 pantallas por vez y guárdalas en `diseno/capturas/` con los números indicados.

---

## Mensaje para Gemini

Vamos con un grupo nuevo de pantallas para Escena, en el mismo estilo Inmersivo oscuro ya aprobado: fondo #0B0D10, tarjetas rgba(255,255,255,0.06) con borde rgba(255,255,255,0.14) sin blur, blur solo en la barra del reproductor y la navegación, acción #F2B705 con texto #121212, coral #FF5A5F solo para reacciones y acciones de quitar, texto #FAF8F5 y secundario #B5B0A8, títulos en Space Grotesk y texto de interfaz en Plus Jakarta Sans de mínimo 16 px, botones de 48 a 52 px, áreas táctiles de 44 px, un solo logo de Escena y contraste mínimo 4,5:1. Todo en español, con textos claros para personas de 18 a más de 60 años. Sin pagos, propinas ni precios dentro de Escena.

**Qué hay de nuevo:** Escena ahora también es para **productores, beatmakers y DJs de electrónica** (techno, house, guaracha). Una misma persona puede tener varios roles en un solo perfil (Artista, Productor, Beatmaker, DJ, Compositor, Mezcla/Máster). Los DJs tienen kit de prensa con rider técnico, fechas destacadas y botón "Contratar". Cada canción muestra **créditos** que llevan al perfil de quien participó, y la persona acreditada debe confirmar. Los productores tienen un **catálogo de beats** con BPM, tonalidad, género y ambiente, con muestras protegidas por su marca de voz (no se descargan), y un botón "Licenciar beat" que lleva a donde ya venden (Escena no cobra nada). Además, **subir música debe ser rapidísimo**: un sencillo en menos de 2 minutos, un EP en menos de 5, también desde el celular; solo el archivo, el título y la casilla de derechos son obligatorios, la subida empieza apenas se elige el archivo y los datos se llenan solos.

Diseña estas pantallas. Para cada una, dame la imagen y las especificaciones (medidas, colores, estados no visibles y animación), como en los grupos anteriores.

**40 · Elegir roles (móvil, 375 px).** Paso del registro de creador: "¿Qué haces en la música?". Tarjetas seleccionables, se puede marcar más de una: Artista o banda, Productor, Beatmaker, DJ, Compositor, Mezcla y máster. Cada una con ícono y una frase corta. Botón "Continuar".

**41 · Perfil de productor (móvil, 375 px).** Mismo esquema del perfil de artista (portada con degradado y velo, foto, nombre, ciudad, insignias de rol como píldoras: "Productor · Beatmaker"). Botón "Seguir" y botón dinámico "Licenciar beats". Pestañas: Beats · Producciones · Sobre mí. Pestaña Beats visible: filtros en chips (Género, BPM, Tonalidad, Ambiente) y lista de beats.

**42 · Perfil de productor (escritorio, 1280 px).** Columna principal con las pestañas y columna lateral con "Ha trabajado con" (fotos redondas de artistas, que llevan a sus perfiles) y "Escúchalo en".

**43 · Tarjeta de beat y su reproducción (móvil).** Fila de beat: portada pequeña, nombre, "92 BPM · La menor · Trap · Oscuro", botón de reproducir y forma de onda que avanza. Pequeño aviso discreto: "Muestra con marca de voz del productor". Menú ⋯ con Licenciar beat, Compartir y Reportar. Mostrar un beat sonando.

**44 · Créditos en la página de una canción (móvil).** Debajo de la historia de la canción, sección "Créditos": Producción, Beat, Composición, Mezcla, Máster y Colaboración, cada uno con foto pequeña y nombre que lleva al perfil. Un crédito sin confirmar se muestra solo con el nombre, en gris, sin enlace.

**45 · Confirmar crédito (móvil).** Notificación abierta: "Camila Ríos te acreditó como Productor en «Entre ríos»", con la portada y botones "Confirmar" (amarillo) y "No soy yo" (secundario). Texto: "Si confirmas, la canción aparecerá en tu perfil".

**46 · Subida rápida, paso 1 (móvil).** "Subir música": zona grande para elegir archivos ("Elige uno o varios archivos") y opción "Pegar enlace de Spotify". Formatos aceptados en texto pequeño. Mostrar el estado con 3 archivos ya elegidos: cada uno con su barra de progreso subiendo, sin bloquear la pantalla.

**47 · Subida rápida, paso 2: datos (móvil).** Mientras sube: portada y título ya llenados con una etiqueta pequeña "Llenado automáticamente", tipo de lanzamiento (Sencillo / EP / Álbum), campo de créditos con "@" mostrando sugerencias de perfiles, BPM y tonalidad detectados, interruptor "Letra explícita", y la casilla sin marcar "Esta música es mía o tengo los derechos". Un aviso amable de revisión automática: "La canción 2 tiene 6 segundos de silencio al inicio. ¿Quieres dejarla así?". Botones "Publicar ahora" y "Programar".

**48 · Subida de un EP (escritorio, 1280 px).** Lista de canciones arrastrables con su número, nombre, duración, progreso de subida y estado (Subiendo, Analizando, Lista). Panel lateral con portada, título del lanzamiento, tipo y créditos generales. Mostrar una canción reordenándose.

**49 · Subir beat (móvil).** Para productores: archivo del beat, nombre, BPM y tonalidad detectados, género y ambiente, la marca de voz ya guardada ("Tu marca de voz: lista ✓", con opción de cambiarla) y una vista previa de la muestra protegida. Campo opcional "Enlace para licenciar". Casilla sin marcar de derechos, incluida la frase "No usa samples sin permiso".

**50 · ¡Publicada! (móvil).** Confirmación con la portada, "Tu canción ya está publicada" y botones "Compartir enlace", "Ver en mi perfil" y "Subir otra". Si hay créditos pendientes: "Avisamos a 2 personas para que confirmen su crédito".

**52 · Perfil de DJ (móvil, 375 px).** Estética de noche electrónica dentro del estilo Inmersivo (degradado del artista más frío y saturado, sin neón chillón ni texto sin velo). Insignias "DJ · Productor", géneros "Techno · House · Guaracha" y "124–132 BPM". Botón "Seguir" y botón dinámico "Contratar". Pestañas: Fechas · Música · Kit de prensa. Pestaña Fechas visible: próximas fechas con día, lugar, ciudad, hora y botón "Boletas".

**53 · Kit de prensa del DJ (móvil).** Biografía corta, galería de fotos de prensa con botón "Descargar fotos", géneros y rango de BPM, rider técnico en lista (por ejemplo: 2 reproductores, mezclador de 4 canales, monitores), redes y botón "Solicitar fecha". Al tocarlo, hoja con fecha, ciudad, lugar, tipo de evento y mensaje (sin precios ni pagos).

**54 · Set con lista de canciones (móvil).** Página de un set grabado con música propia: portada, duración larga (1:32:00), forma de onda con marcas de cada canción y lista de canciones con su minuto de inicio; tocar una salta a ese minuto. Etiqueta "Set con música propia". Variante: set externo, que se muestra como tarjeta con el botón "Escuchar en su plataforma".

**51 · Convocatorias (móvil, fase 3).** Tablero "Convocatorias en Cúcuta" con filtros "Busco voz", "Busco productor", "Busco banda", "Busco DJ". Tarjetas con quién publica, qué busca, género y un botón "Me interesa". Sin precios ni pagos.

Reglas que no cambian: casillas de consentimiento siempre sin marcar, íconos de plataformas en blanco, un solo logo, nada de propinas ni pagos, y todo gesto (arrastrar) con alternativa por botón.


---

## Segunda tanda: versiones de computador (1280 px)

Toda la aplicación es responsiva. Pídele a Gemini estas versiones de escritorio, con barra superior de navegación (Inicio, Explorar, Subir música, Mi perfil), contenido con ancho máximo ~1200 px y el mismo estilo:

> Ahora necesito las versiones de computador (1280 px) de estas pantallas, con el mismo estilo y el logo oficial de Escena (el de las pantallas aprobadas, no otro). Todo en español.
> - **42 · Perfil de productor (escritorio):** columna principal con las pestañas Beats · Producciones · Sobre mí y la lista de beats en tabla (nombre, BPM, tonalidad, género, ambiente, reproducir); columna lateral con "Ha trabajado con" y "Escúchalo en".
> - **43b · Catálogo de beats (escritorio):** filtros a la izquierda (Género, BPM con deslizador de rango, Tonalidad, Ambiente) y resultados en cuadrícula de tarjetas con forma de onda.
> - **51b · Convocatorias (escritorio):** cuadrícula de 2 o 3 columnas con filtros arriba; la navegación conserva Explorar.
> - **52b · Perfil de DJ (escritorio):** columna principal con Fechas · Música · Kit de prensa y columna lateral con géneros, rango de BPM y botón "Contratar".
> - **53b · Solicitar fecha (escritorio):** el formulario como diálogo centrado de unos 560 px sobre el kit de prensa.
> - **54b · Set del DJ (escritorio):** forma de onda ancha con marcas de cada canción y la lista de canciones al lado.
