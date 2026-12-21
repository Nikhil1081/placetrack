import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: process.env.GITHUB_ACTIONS ? '/placetrack/' : '/',
  // In development, /api is forwarded to Express, so the browser sees one origin.
  server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } },
});
