import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  build: { license: { fileName: 'licenses/dependencies.md' } },
  plugins: [preact()],
});
