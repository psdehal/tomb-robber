import { defineConfig } from 'vite';

export default defineConfig({
  base: '/tomb-robber/',
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    assetsDir: 'assets'
  }
});
