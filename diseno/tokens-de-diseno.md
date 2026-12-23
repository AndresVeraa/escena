# Tokens de diseño de Escena

Fuente: Gemini, paleta de la versión 1. Al final, los tokens agregados en la revisión.

Aquí tienes la lista de tokens de diseño de **Escena** basada en la paleta de la versión 1, lista para copiar y pasar directo a CSS, Tailwind o React Native:

### 1. Colores

```css
/* Colores de marca */
--color-brand-black: #121212;   /* Negro profundo */
--color-brand-red: #D92323;     /* Rojo carmesí */
--color-brand-yellow: #F2B705;  /* Amarillo vibrante */
--color-brand-white: #FAF8F5;   /* Blanco cálido */
--color-brand-sky: #EBF3F5;     /* Celeste suave */

/* Modo claro (por defecto) */
--color-light-bg: #FAF8F5;
--color-light-surface: #FFFFFF;
--color-light-border: #E2DDD5;
--color-light-text: #121212;
--color-light-text-secondary: #5A544B;
--color-light-red-text: #D92323;

/* Modo oscuro */
--color-dark-bg: #121212;
--color-dark-surface: #1E1E1E;
--color-dark-border: #2D2D2D;
--color-dark-text: #FAF8F5;
--color-dark-text-secondary: #A8A298;
--color-dark-red-text: #FF6B6B; /* Ajuste 4.5:1+ sobre fondo oscuro */

```

**Reglas de contraste:**

* **Amarillo `#F2B705`:** Nunca se usa como color de texto sobre fondo claro. Solo se usa como fondo de botones o insignias con texto en **Negro profundo `#121212`**.
* **Rojo para texto:** `#D92323` en modo claro; `#FF6B6B` en modo oscuro.
* **Color de acento del artista:** El texto encima alterna automáticamente entre `#121212` y `#FAF8F5` para mantener un contraste mínimo de **4.5:1**.

---

### 2. Tipografías

* **Títulos y logo (`--font-display`):** `Space Grotesk` (alternativa: `Bricolage Grotesque`)
* `display`: `32px` (2rem) · `line-height: 1.15` · `font-weight: 700`
* `h1`: `24px` (1.5rem) · `line-height: 1.2` · `font-weight: 700`
* `h2`: `20px` (1.25rem) · `line-height: 1.25` · `font-weight: 600`
* `h3`: `18px` (1.125rem) · `line-height: 1.3` · `font-weight: 600`


* **Interfaz y lectura (`--font-sans`):** `Plus Jakarta Sans`
* `body`: `16px` (1rem, tamaño mínimo de lectura) · `line-height: 1.5` · `font-weight: 400` / `500`
* `button`: `16px` (1rem) · `line-height: 1` · `font-weight: 600`
* `caption`: `14px` (0.875rem) · `line-height: 1.4` · `font-weight: 500`
* `micro`: `12px` (0.75rem) · `line-height: 1.2` · `font-weight: 600`


* **Acento puntual (`--font-accent`):** `Caveat`
* `accent`: `18px`–`22px` · `line-height: 1.2` · `font-weight: 600`
* Uso exclusivo para notas cortas del artista o detalles decorativos.



---

### 3. Escala de espaciados

```css
--space-1: 4px;   /* 0.25rem */
--space-2: 8px;   /* 0.5rem  */
--space-3: 12px;  /* 0.75rem */
--space-4: 16px;  /* 1rem    */
--space-6: 24px;  /* 1.5rem  */
--space-8: 32px;  /* 2rem    */
--space-12: 48px; /* 3rem    */

```

---

### 4. Radios de esquinas

```css
--radius-sm: 8px;      /* Etiquetas, campos de texto, portadas pequeñas */
--radius-md: 12px;     /* Botones secundarios, tarjetas internas */
--radius-lg: 16px;     /* Tarjetas de publicación, modales */
--radius-xl: 24px;     /* Hojas inferiores (bottom sheets) */
--radius-full: 9999px; /* Botón principal, píldoras, avatares y vinilo */

```

---

### 5. Sombras

```css
/* Modo claro */
--shadow-sm: 0 1px 2px rgba(18, 18, 18, 0.06);
--shadow-md: 0 4px 12px rgba(18, 18, 18, 0.08);
--shadow-player: 0 -4px 20px rgba(18, 18, 18, 0.10);

/* Modo oscuro */
--shadow-dark-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
--shadow-dark-md: 0 6px 18px rgba(0, 0, 0, 0.45);
--shadow-dark-player: 0 -4px 24px rgba(0, 0, 0, 0.55);

```

---

### 6. Medidas de interacción

* **Botón principal:** alto `52px` · padding horizontal `24px` · radio `9999px`.
* **Botón secundario:** alto `48px` · padding horizontal `20px` · borde `1.5px` · radio `12px`.
* **Área táctil mínima:** `44px × 44px` (íconos, enlaces a plataformas y controles).
* **Barra del reproductor inferior:** alto `72px`.
* **Barra de navegación inferior (app):** alto `64px` (+ *safe area*).
* **Barra de navegación superior (web):** alto `64px`.

---


---

### 7. Tokens agregados en la revisión

```css
/* Foco visible para teclado */
--focus-ring: 0 0 0 3px #121212, 0 0 0 5px #F2B705; /* modo claro */
--focus-ring-dark: 0 0 0 3px #FAF8F5, 0 0 0 5px #F2B705; /* modo oscuro */

/* Movimiento */
--motion-fast: 200ms;
--motion-base: 300ms;
--motion-slow: 350ms;
--motion-reduced: 150ms; /* fundido simple con prefers-reduced-motion */
--ease-standard: cubic-bezier(0.2, 0, 0, 1);

/* Puntos de quiebre (diseño responsivo, mobile first) */
--bp-tablet: 768px;
--bp-desktop: 1280px;
```

**Reglas adicionales:**

* Texto rojo sobre celeste (por ejemplo, la píldora de próximo concierto): `#D92323` sobre `#EBF3F5` da 4,43:1. Usar el rojo oscuro `#B81D1D`, que da 5,78:1.
* `micro` (12 px) solo para insignias cortas y metadatos; nunca para información que el usuario necesite leer para actuar.
* Celeste suave `#EBF3F5` para avisos informativos como "Gratis durante el lanzamiento".

---

## Estilo inmersivo (aprobado, reemplaza al modo claro como estilo por defecto)

Escena es **oscura por defecto**. El modo claro queda para más adelante.

```css
--bg: #0B0D10;                         /* negro obsidiana */
--surface: rgba(255, 255, 255, 0.08);  /* tarjetas, botones secundarios, píldoras (sin blur) */
--surface-border: 1px solid rgba(255, 255, 255, 0.14);
--glass: blur(16px);                   /* SOLO barra del reproductor y barras de navegación */
--text: #FAF8F5;
--text-secondary: #B5B0A8;
--action: #F2B705;                     /* Escuchar, Fundador, pestaña activa; texto #121212 */
--reaction: #FF5A5F;                   /* corazones y puntos de notificación */
--veil: linear-gradient(to bottom, rgba(11, 13, 16, 0.5), #0B0D10);
/* Degradado del artista: radial, con colores extraídos de su portada o foto (ej. #0F3A42 y #9E4718) */
```

**Reglas:**
* Todo texto sobre foto o degradado lleva detrás el velo de al menos 50%.
* Degradados animados solo en el encabezado del perfil y en el reproductor; estáticos con `prefers-reduced-motion`, y transiciones de 150 ms en fundido.
* Íconos de plataformas en blanco monocromo sobre fondo oscuro, iguales en todas las pantallas.

---

## Escala tipográfica marcada (22 de diciembre de 2026, reemplaza a la de la sección 2)

Tomada de `docs/patrones-de-diseno.md`: el nombre del artista o de la canción es enorme y lo demás es pequeño y tenue. Títulos en Space Grotesk 700 con las letras un poco más juntas.

| Token | Tamaño | Uso |
| --- | --- | --- |
| `micro` | 12 px | Insignias y metadatos cortos |
| `leyenda` | 14 px | Datos secundarios (año, duración) |
| `cuerpo` / `boton` | 16 px | Lectura y botones (mínimo de lectura) |
| `h3` | 20 px · −0,01em | Título de sección y de tarjeta |
| `h2` | 28 px · −0,015em | Título de la canción en el reproductor, títulos grandes |
| `h1` | 40 px · −0,02em | Título de página; nombre del artista en celular |
| `display` | 56 px · −0,025em | Nombre del artista en tableta |
| `nombre` | 72 px · −0,03em | Nombre del artista en computador |
| `nombre-xl` | 96 px · −0,035em | Nombre del artista en pantallas grandes |
