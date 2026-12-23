import { defineConfig } from 'drizzle-kit';

// Genera las migraciones a partir de las tablas de cada módulo: `pnpm migracion:crear`.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/**/tablas.ts',
  out: './migraciones',
});
