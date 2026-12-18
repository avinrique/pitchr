import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development, multiplayer calls go to the local server (`npm run server`).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // MALE_VOICE_ID and FEMALE_VOICE_ID (Gradium voices) are read from .env alongside the usual VITE_ variables.
  envPrefix: ['VITE_', 'MALE_VOICE_ID', 'FEMALE_VOICE_ID'],
  server: { proxy: {
    '/api': { target: 'http://localhost:8787', changeOrigin: true },
    // Gradium text-to-speech, proxied in development so the browser doesn't hit CORS limits.
    '/gradium': { target: 'https://api.gradium.ai', changeOrigin: true, rewrite: path => path.replace(/^\/gradium/, '') },
  } },
});
