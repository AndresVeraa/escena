# Pedido para Gemini: tocadiscos y casete realistas por capas

Cómo usarlo: copia en Gemini el bloque "Contexto" y luego un pedido a la vez, en el orden en que aparecen. Primero se pide la imagen completa de referencia y, cuando te guste, las capas sacadas de esa misma imagen, para que todas coincidan. Guarda cada archivo con el nombre indicado en `diseno/capas/tocadiscos/` o `diseno/capas/casete/`.

---

## Contexto (pegar primero)

Estoy diseñando Escena, una red social de música para artistas independientes. Cada artista tiene un reproductor con temas que imitan aparatos de otras épocas. La interfaz es oscura (fondo #0B0D10) con acentos amarillo #F2B705.

Necesito ilustraciones **realistas por capas** de un tocadiscos y de una casetera. El código va a animar las piezas que se mueven (el disco gira, el brazo se desplaza, los carretes giran), así que cada pieza móvil debe venir en una imagen separada.

Reglas para todas las imágenes:
- Diseño **original**. Que evoque la época, sin copiar ningún modelo real. Sin logos, marcas, letras, números ni textos de ningún tipo.
- Fotorrealista, como un render de producto de alta calidad: materiales creíbles, reflejos, desgaste leve y sombras suaves.
- Una sola luz suave desde arriba a la izquierda, igual en todas las imágenes.
- Fondo liso de un solo color verde puro #00FF00, sin sombras ni degradados sobre él, para poder recortarlo. Ninguna pieza puede tener verde.
- Imagen cuadrada de 2048 × 2048 px, con la pieza centrada y la misma escala en todas las capas del mismo aparato.

---

## Tocadiscos

Vista **cenital exacta**: la cámara mira desde arriba, perpendicular al aparato, sin perspectiva. Es indispensable: el disco debe verse como un círculo perfecto para poder girarlo en el código.

Materiales: base de madera de nogal oscura con bordes redondeados, plato de aluminio cepillado con tapete negro de goma, brazo metálico plateado con contrapeso.

### Pedido 1 · Referencia completa
Genera el tocadiscos completo, visto desde arriba, con un disco de vinilo negro puesto y el brazo descansando en su soporte, fuera del disco. La etiqueta central del disco debe ser un círculo liso de color crema, sin nada escrito (solo para la referencia; en las capas el disco va sin etiqueta).

### Pedido 2 · Capas (a partir de la referencia aprobada)
Con exactamente el mismo diseño, escala, luz y posición de la imagen anterior, genera por separado:

1. `base.png`: el tocadiscos sin disco, sin plato y sin brazo; solo la base, el soporte del brazo, la perilla de velocidad y el botón de encendido. Debe verse el hueco donde va el plato.
2. `plato.png`: solo el plato de aluminio con su tapete y los puntos estroboscópicos del borde, perfectamente circular y centrado en la imagen.
3. `disco.png`: solo el disco de vinilo negro, perfectamente circular y centrado, con surcos finos visibles y el borde liso exterior. **Sin etiqueta**: el centro es vinilo negro liso con el agujero, porque la etiqueta la genera el código con la portada y el nombre de la canción. **Sin brillos ni reflejos**: el brillo lo pone el código.
4. `brazo.png`: solo el brazo con la cápsula, la aguja y el contrapeso, **descansando en su soporte, en la misma posición y escala de la referencia**. Así la imagen calza encima de `base.png` sin moverla; el punto de giro lo mide el calibrador.

La base y el brazo comparten el mismo lienzo que la referencia. El plato y el disco pueden venir centrados en su propio lienzo: el script los recorta y los escala al tamaño del plato. La sombra del brazo y el brillo del disco los pone el código.

---

## Casetera

Vista **frontal exacta**: la cámara mira de frente, sin perspectiva. Proporción casi cuadrada (como el tocadiscos), para que llene la pantalla del celular: la puerta del casete arriba al centro, la fila de teclas debajo y los dos medidores y el contador abajo.

Materiales: frente de aluminio cepillado plateado, detalles en negro mate, teclas mecánicas plateadas, medidores de aguja con fondo crema iluminado en ámbar cálido y un contador mecánico de tres dígitos.

**Importante: nada de plástico o vidrio transparente.** Sobre el fondo verde, lo transparente se tiñe de verde y no se puede recortar. Las ventanas van vacías (en verde) y el código dibuja el acrílico, los carretes y la cinta.

### Pedido 3 · Referencia completa
Genera la casetera completa de frente, con un casete adentro visible a través de la puerta, las teclas en fila y los dos medidores con el contador entre ellos. Sin letras, números, logos ni marcas (en los medidores solo rayitas de escala).

### Pedido 4 · Capas (a partir de la referencia aprobada)
En cada pedido agrega: "Misma escala, luz, posición y encuadre de la referencia. Solo la pieza pedida; todo lo demás verde #00FF00. Sin reflejos fuertes."

1. `cuerpo.png`: la casetera sin casete y sin teclas. La ventana de la puerta, los huecos de las teclas, las caras de los medidores (sin agujas) y la ventanita del contador (sin números) quedan vacíos, en verde.
2. `casete.png`: solo el casete, de frente, de plástico **opaco** negro con una etiqueta de papel crema lisa, sin nada escrito. La ventana central y los dos huecos de los carretes, vacíos en verde.
3. `eje-carrete.png`: un solo eje de carrete blanco con sus dientes, de frente, perfectamente circular. Esta es la única pieza que va **centrada** en la imagen, porque es la que gira.
4. `tecla.png`: una sola tecla mecánica plateada, levantada, de frente, sin símbolo (el código pone el ícono).
5. `cara-medidor.png`: la cara de un medidor, fondo crema iluminado con rayitas de escala, sin números ni letras, sin aguja.
6. `aguja-medidor.png`: solo la aguja negra de un medidor, en vertical.

La cinta café que se pasa de un carrete al otro, el acrílico de las ventanas y los números del contador los dibuja el código.

---

## Después de Gemini

Cuando tengas las capas guardadas, avísale a Claude Code. Él quita el fondo verde, convierte los archivos a WebP de 1024 px, ajusta la alineación con el calibrador (/diseno/calibrar) y escribe el manifiesto del tema.

### Medidas que se ajustan en el calibrador

El manifiesto del tema (`apps/web/src/componentes/reproductor/temas/tocadiscos/tema.json`) guarda, en píxeles del lienzo de 1024 de la base:

- `recorte`: la parte del lienzo que se muestra (el aparato sin el fondo sobrante).
- `centro` y `plato.radio`: dónde va el plato y de qué tamaño.
- `disco.radio`, `disco.radioEtiqueta`, `disco.radioSurcoExterior` y `disco.radioSurcoInterior`: el tamaño del disco, de la etiqueta y dónde empiezan y terminan los surcos (la aguja va del exterior al interior según el avance de la canción).
- `brazo.pivote` y `brazo.aguja`: el eje de giro del brazo y la punta de la aguja con el brazo en reposo, tal como viene dibujado.
- `brazo.escalaLevantado`: cuánto crece el brazo al levantarse (da la sensación de altura).
- `funda`: tamaño de la funda con la portada y cuánto se aleja el disco al cambiar de canción.

Si Gemini entrega capas nuevas, se reemplazan los PNG en `diseno/capas/tocadiscos/`, se corre `pnpm --filter @escena/web capas:tocadiscos` y se revisan estas medidas en `/diseno/calibrar` (solo en desarrollo).

Por qué fondo verde y no transparente: Gemini casi nunca entrega transparencia real; un verde puro se recorta limpio.

Si Gemini cambia el diseño entre una capa y otra, recuérdale: "Mantén exactamente el mismo diseño, escala, luz y posición de la referencia".
