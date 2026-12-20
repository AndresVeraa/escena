# Casetera: capas y geometría aproximada (versión 2)

Lienzo de 1024 × 1024, fondo transparente. Todas las capas están alineadas con `cuerpo.png`, salvo `eje-carrete.png`, que viene centrado en su propio lienzo porque gira. Medidas en píxeles (x izquierda → derecha, y arriba → abajo).

Nota: esta versión del cuerpo es distinta de `referencia.webp` (Gemini cambió el diseño al pedir las piezas). Se adopta la versión 2 porque las teclas, los medidores y las agujas encajan con ella. La versión 1 quedó en `borradores/`.

## Orden de las capas (de atrás hacia adelante)

1. Fondo oscuro de la puerta (x 288–736, y 249–508).
2. Rollos de cinta (los dibuja el código).
3. Ejes (`eje-carrete.png`, girando).
4. `casete.png`.
5. Acrílico ahumado y reflejo fijo sobre la puerta (código).
6. `cara-medidor.png` (izquierda tal cual; derecha, la misma imagen desplazada +469 px en x).
7. `aguja-medidor.png` (dos copias, cada una girando sobre su pivote).
8. Dígitos del contador (código).
9. `cuerpo.png`.
10. `tecla.png` × 6, encima del cuerpo.

## Medidas

- **Puerta:** hueco x 288–736, y 249–508. Las pestañas de las esquinas son parte del cuerpo y quedan delante del casete, como en una casetera real.
- **Casete:** ya colocado en x 310–714, y 249–508. Huecos de los ejes centrados en (424, 365) y (600, 365), radio ≈ 24. Ventana central ≈ x 467–556, y 340–386. Etiqueta crema para escribir el lanzamiento con Caveat: ≈ x 333–690, y 270–436.
- **Eje del carrete:** `eje-carrete.png` mide 401 × 401 con el centro en (200, 200) y radio exterior ≈ 193. Escalarlo a radio ≈ 22–24 para que llene cada hueco.
- **Rollos de cinta:** centrados en cada eje, café oscuro; el radio va de ≈ 30 (vacío) a ≈ 75 (lleno) en este lienzo. Solo se ven por la ventana central y alrededor de los ejes.
- **Teclas:** 6 huecos en y 612–678: x 274–343, 361–424, 440–503, 519–583, 599–663 y 680–749. `tecla.png` viene alineada con el primer hueco (x 270–353, y 613–677); para cada hueco se ajusta el ancho al hueco + ≈ 12 px. Hundida: bajarla ≈ 6 px y oscurecerla un poco. Orden: Expulsar, Retroceder, Play, Adelantar, Stop, Pausa.
- **Medidores:** caras visibles x 173–381 y 642–850, en y 740–844. Pivote de la aguja izquierda ≈ (276,5; 855) y de la derecha ≈ (745,5; 855). Ángulo de reposo ≈ +40° (a la izquierda) y máximo ≈ −40°.
- **Contador:** ventanita x 446–531, y 780–812, tres ruedas de dígitos. El botón de reinicio a su derecha ya está dibujado en el cuerpo.

`borradores/vista-previa-v2.png` muestra todo montado con cinta, ejes, etiqueta y dígitos provisionales.
