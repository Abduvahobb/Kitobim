import { defineConfig } from 'vite';

// base: './' — ilova Android (Capacitor) ichida fayl sifatida ochiladi.
// Bitta JS fayl: ilova kodi internetdan yangilanganda (tools/live.mjs) bo'laklarga bo'linmagan bo'lishi kerak.
export default defineConfig({
  base: './',
  build: {
    target: 'es2017',
    outDir: 'dist',
    chunkSizeWarningLimit: 3000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
