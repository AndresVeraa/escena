# Temas del reproductor: cada aparato como funciona de verdad

Todos los temas comparten **la misma música y la misma lógica de lanzamientos**: el audio, la lista y los controles van canción por canción, como en Spotify, y cada canción se puede elegir, saltar, repetir o poner en una playlist. Lo que cambia entre temas es **cómo el aparato representa el lanzamiento y cómo se mueve**, imitando el objeto real.

Regla de oro: nada de esto puede hacer esperar a la persona más de unos 2 segundos, y con "reducir movimiento" todo se vuelve un fundido corto.

## 1. Lo que comparten todos

**Motor de audio único.** Los temas no tocan el audio: solo dibujan y anuncian cuándo el aparato está "listo para sonar" (la aguja tocó el disco, la cinta llegó al punto, el CD encontró la pista). Si un tema no avisa a tiempo, la música suena igual al cabo de un tiempo máximo.

**Contrato de tema.** Cada tema implementa las mismas acciones y decide cómo se ven:

| Acción | Qué significa |
| --- | --- |
| cargar lanzamiento | Poner en el aparato el soporte de ese lanzamiento (disco, cinta, CD, carpeta…) |
| ir a canción | Llegar al inicio (o a un segundo) de una canción del soporte cargado |
| reproducir / pausar / reanudar | Lo que haga el aparato real |
| siguiente / anterior | Movimiento propio del aparato dentro del mismo soporte |
| cambiar de soporte | Solo cuando la canción que viene es de otro lanzamiento |
| fin de la cola | Cómo queda el aparato en reposo |

**Lanzamiento → soporte físico.** Cada tema traduce el tipo de lanzamiento (sencillo, EP, álbum) a su formato real:

| Tema | Sencillo | EP | Álbum | Cambia de soporte cuando… |
| --- | --- | --- | --- | --- |
| Tocadiscos | Disco de 7" a 45 rpm | Disco de 12" a 33⅓ | Disco de 12" a 33⅓ | cambia el lanzamiento |
| Casete | Casete corto | Casete | Casete con lado A y B | cambia el lanzamiento |
| CD portátil | CD pequeño de 8 cm | CD | CD | cambia el lanzamiento |
| Minidisco | Minidisco | Minidisco | Minidisco | cambia el lanzamiento |
| MP3 | Carpeta | Carpeta | Carpeta | nunca: todo está en la memoria |
| Rocola | Un disco de 7" por canción | Un disco de 7" por canción | Un disco de 7" por canción | cambia la canción |
| Gramófono | Un disco de 78 por canción | Un disco por canción, guardados en un "álbum" de fundas | Igual | cambia la canción |
| Radio | Una emisora por lanzamiento | — | — | cambia el lanzamiento |

**Accesibilidad.** El dibujo es decorativo: los controles reales siempre son botones con nombre. La barra de progreso muestra la canción actual. Todo gesto (arrastrar el brazo, girar el dial) tiene un botón equivalente.

**Diseños originales.** Cada aparato evoca su época sin copiar productos reales: sin logos, sin nombres de marca y sin formas idénticas a un modelo famoso. En la interfaz se usan nombres genéricos (casete portátil, CD portátil), nunca nombres de marca.

---

## 2. Cada tema

### Tocadiscos (hecho)
- El plato acelera y frena con inercia; 33⅓ o 45 rpm según el disco.
- La aguja avanza del borde al centro durante todo el lado; entre canciones hay anillos lisos.
- Elegir una canción: el brazo se levanta, viaja a su anillo y baja.
- Pausa: el brazo se levanta y el plato sigue; frena a los 2 minutos.
- Cambio de lanzamiento: el disco sale en su funda y entra el otro.
- Después: voltear al lado B y álbumes dobles.

### Casete (hecho, con dibujo provisional hasta tener las capas de Gemini)
- La cinta corre a velocidad constante: el carrete lleno gira lento y el vacío rápido, y se invierte a lo largo del lado.
- **Contador mecánico de tres dígitos** que avanza con la cinta (muy característico).
- Siguiente o anterior en el mismo casete: tecla de adelantar o retroceder hundida, carretes girando rápido, sonido de cinta corriendo, y arranca.
- Teclas que se hunden y se quedan abajo; Stop las suelta; Expulsar abre la puerta y el casete salta.
- Álbum largo: al terminar el lado A, el casete se voltea (o hace "auto-reverse" con una flecha que cambia de sentido).
- Etiqueta escrita a mano con la letra Caveat (la de acento del sistema de diseño).
- Medidores de aguja con la envolvente de volumen calculada de antemano.

### Radiocasete grande (fase 3)
- Misma lógica del casete, más parlantes cuyos conos vibran con los graves y luces de nivel.
- Asa y antena como decoración; el dial de radio no se usa.

### CD portátil (fase 3)
- El CD gira muy rápido (cientos de vueltas por minuto) y solo se ve borroso por la tapa transparente.
- Pantalla de cristal líquido con número de pista, tiempo y modo (normal, repetir, aleatorio).
- Lo que lo distingue: **saltar de canción es casi instantáneo**, con un pequeño zumbido del lector buscando la pista y el número cambiando en la pantalla.
- Cambio de lanzamiento: la tapa se abre, sale un CD y entra otro.
- Indicador de "antisaltos" que se enciende al arrancar.

### Minidisco (fase 3)
- El disco va dentro de un cartucho que entra por una ranura.
- La pantalla muestra el **título de la canción desplazándose**, porque el minidisco sí guardaba títulos.
- Saltos rápidos como el CD.

### MP3 de llavero (fase 3)
- No hay soporte físico: todo está en la memoria. Cada lanzamiento es una carpeta.
- Pantalla pequeña monocromática con el título desplazándose, número de pista e ícono de batería.
- Un LED que parpadea mientras suena.
- Siguiente y anterior instantáneos; cambiar de lanzamiento es cambiar de carpeta en el menú.

### Reproductor de bolsillo (fase 3)
- Menús por niveles: Artista → Lanzamiento → Canción, con la portada en pantalla.
- Se navega girando un control. **Cuidado legal:** no puede parecerse a la rueda táctil de un reproductor famoso (frente blanco, rueda circular con botón central y palabras alrededor). Usar otra forma: una perilla giratoria lateral o un dial de pulgar.

### Rocola (fase 3)
- Cada canción tiene un código de letra y número (A1, A2, B1…) en un tablero con los títulos.
- Elegir una canción: un brazo mecánico busca su disco de 7" en el carrusel, lo pone en el plato y la aguja baja.
- Luces y cromados animados mientras suena.
- **Sin monedas ni ranura para pagar:** en Escena nunca se pide dinero para escuchar.

### Gramófono (fase 3, el más difícil de desbloquear)
- Un disco de 78 rpm por canción, como en la época (cada lado duraba unos 3 minutos).
- Al dar play, la manivela da unas vueltas (se "le da cuerda") y la bocina vibra suavemente.
- Cambio de canción: se cambia el disco; un lanzamiento con varias canciones se muestra como un **álbum de fundas** (de ahí viene la palabra "álbum").
- El sonido no se altera: el ambiente antiguo es solo visual, más un crujido opcional al bajar la aguja.

### Radio antigua (fase 3)
- Cada lanzamiento es una "emisora" y cada canción, una posición del dial.
- Elegir una canción: la aguja del dial se desliza a su frecuencia, con un instante de estática al pasar, y la válvula se ilumina al calentar.
- Es el tema que menos se parece al original, porque una radio real no deja elegir canción; por eso el dial hace de lista.

---

## 3. Orden de trabajo

1. **Hecho:** el contrato común de tema (`temas/contrato.ts` y `temas/useAparato.ts`); el tocadiscos y el casete lo usan.
2. **Lanzamiento:** tocadiscos y casete.
3. **Fase 3 (temas desbloqueables):** MP3, CD portátil, radiocasete, minidisco, reproductor de bolsillo, radio, rocola y gramófono, uno por uno. Para cada uno: capas realistas desde Gemini, calibrador, manifiesto y pruebas del motor.
