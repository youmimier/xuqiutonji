import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages 子路径部署：默认 /xuqiutonji/，本地或根域部署可用 VITE_BASE 覆盖
const base = process.env.VITE_BASE ?? '/xuqiutonji/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
  },
});
