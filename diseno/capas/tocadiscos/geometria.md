# Tocadiscos: capas y geometría aproximada

Capas (lienzo 1024 × 1024, fondo transparente, mismas coordenadas que `referencia.webp`):

- `base.png`: base de madera con la placa del brazo, el soporte, la perilla y la palanca. Conserva la sombra del borde como semitransparencia.
- `plato.png`: plato con puntos estroboscópicos. Centro ≈ (454, 513), diámetro ≈ 630 px.
- `disco.png`: disco sin etiqueta ni reflejos, reconstruido para que sea perfectamente simétrico. **Ojo: viene centrado en su propio lienzo** (centro 511,5 × 511,5, radio 363,5 px). Para que coincida con la referencia hay que escalarlo a radio ≈ 289 px (factor ≈ 0,795) y centrarlo en (454, 513). Agujero central de radio ≈ 13 px.
- `brazo.png`: brazo limpio (contrapeso, eje, horquilla, tubo, cápsula y aguja), sin piezas de la base. Dibujado en posición de reposo. Pivote ≈ (812, 320).

Ángulos aproximados (girando `brazo.png` alrededor del pivote, negativo = hacia el disco):

- reposo: 0°;
- aguja en el borde exterior del disco: ≈ −20°;
- aguja al final de la música: pendiente de medir con el calibrador.

Todo esto son medidas aproximadas: ajústalas en /diseno/calibrar y guárdalas en el manifiesto `tema.json`.

`vista-previa-capas.png` y `vista-previa-sonando.png` muestran las capas montadas, en reposo y con el brazo girado −24°.
