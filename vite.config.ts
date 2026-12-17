import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { photoManifestPlugin } from './vite-plugins/photo-manifest';

// `base: './'` keeps every asset relative, so the same build works on Vercel,
// Netlify, GitHub Pages project sites and any sub-folder static host.
export default defineConfig({
  plugins: [react(), photoManifestPlugin()],
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
  },
});
