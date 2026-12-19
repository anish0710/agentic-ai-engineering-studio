import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base + HashRouter means the build works on GitHub Pages (any repo name),
// Netlify, Vercel or a plain static server without rewrite rules.
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('@mui') || id.includes('@emotion')) return 'vendor-mui';
          if (id.includes('react-redux') || id.includes('@reduxjs') || id.includes('redux-saga')) return 'vendor-redux';
          // Do NOT force prismjs/components/* into manualChunks — they are lazy-loaded
          // by ensurePrismLanguages() after globalThis.Prism is assigned.
          if (id.includes('react-markdown') || id.includes('remark-')) return 'vendor-markdown';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});
