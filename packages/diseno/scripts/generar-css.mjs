// Genera dist/tokens.css a partir de los tokens compilados (dist/tokens.js) y src/base.css.
// Se ejecuta en `pnpm build`. No edites dist/tokens.css a mano.
import { readFile, writeFile } from 'node:fs/promises';
import {
  anilloFoco,
  colores,
  degradadoArtista,
  medidas,
  movimiento,
  radios,
  sombras,
  tipografia,
  velo,
} from '../dist/tokens.js';

const familias = {
  display: 'var(--fuente-display), ui-sans-serif, system-ui, sans-serif',
  sans: 'var(--fuente-sans), ui-sans-serif, system-ui, sans-serif',
  acento: 'var(--fuente-acento), cursive',
};

const kebab = (texto) => texto.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);
const lineas = (objeto, prefijo) =>
  Object.entries(objeto).map(
    ([nombre, valor]) => `  --${prefijo}-${kebab(nombre)}: ${valor};`,
  );

const tema = [
  // Se borran los valores por defecto de Tailwind: solo existen los colores, tamaños,
  // radios y sombras de Escena. Así nadie usa por error un color fuera de la paleta.
  '  --color-*: initial;',
  '  --font-*: initial;',
  '  --text-*: initial;',
  '  --radius-*: initial;',
  '  --shadow-*: initial;',
  ...lineas(colores, 'color'),
  ...lineas(familias, 'font'),
  ...Object.entries(tipografia).flatMap(([nombre, t]) => [
    `  --text-${nombre}: ${t.tamano};`,
    `  --text-${nombre}--line-height: ${t.interlineado};`,
    `  --text-${nombre}--font-weight: ${t.peso};`,
    ...('espaciado' in t
      ? [`  --text-${nombre}--letter-spacing: ${t.espaciado};`]
      : []),
  ]),
  ...lineas(radios, 'radius'),
  ...lineas(sombras, 'shadow'),
  `  --ease-estandar: ${movimiento.curva};`,
];

const raiz = [
  `  --velo: ${velo};`,
  `  --anillo-foco: ${anilloFoco};`,
  `  --degradado-primario: ${degradadoArtista.primario};`,
  `  --degradado-secundario: ${degradadoArtista.secundario};`,
  `  --duracion-rapida: ${movimiento.rapido};`,
  `  --duracion-base: ${movimiento.base};`,
  `  --duracion-lenta: ${movimiento.lento};`,
  `  --duracion-reducida: ${movimiento.reducido};`,
  ...lineas(medidas, 'alto'),
];

const base = await readFile(
  new URL('../src/base.css', import.meta.url),
  'utf8',
);

const css = `/* Generado desde packages/diseno/src/tokens.ts. No editar a mano. */

@theme {
${tema.join('\n')}
}

:root {
${raiz.join('\n')}
}

${base}`;

await writeFile(new URL('../dist/tokens.css', import.meta.url), css);
console.log('dist/tokens.css generado');
