import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: 'public',
  build: {
    target: 'esnext',
    rollupOptions: { input: { main: 'index.html', jolt: 'jolt.html' } },
    chunkSizeWarningLimit: 2500,
  },
});
