import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('todos los formularios usan post: sin JavaScript, lo escrito no va en la dirección', () => {
  const sinPost = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((a) => a.endsWith('.tsx'))
    .filter((archivo) =>
      (
        readFileSync(`src/${archivo}`, 'utf8').match(/<form\b[^>]*/g) ?? []
      ).some((f) => !f.includes('method="post"') && f !== '<form'),
    );
  expect(sinPost).toEqual([]);
});
