import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: 'public',
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2500,
  },
});
