import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  server: { port: 5190, strictPort: true },
  build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 },
});
