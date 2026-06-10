import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build deployable on any static host or sub-path
// (Vercel, Cloudflare Pages, GitHub Pages) without configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
});
