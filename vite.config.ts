import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build deployable on any static host or sub-path
// (Vercel, Cloudflare Pages, GitHub Pages) without configuration.

// CSP is injected into the production HTML only — in dev it would block the
// Vite client, the inline react-refresh preamble and the HMR websocket.
// Inline <script> blocks (e.g. a pre-paint theme bootstrap) get individual
// sha256 allowances instead of a blanket 'unsafe-inline'.
const cspPlugin = (): Plugin => ({
  name: 'careerdreamer-csp',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const hashes = [
        ...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi),
      ].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
      const csp = [
        "default-src 'self'",
        `script-src 'self'${hashes.length ? ` ${hashes.join(' ')}` : ''}`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob:",
        "connect-src 'none'",
        "object-src 'none'",
        "base-uri 'none'",
      ].join('; ');
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), cspPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-dom') || id.includes('/react/')) return 'react';
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('@react-three')) return 'react-three';
          if (id.includes('postprocessing')) return 'postprocessing';
          if (id.includes('/three/')) return 'three';
          return undefined;
        },
      },
    },
  },
});
