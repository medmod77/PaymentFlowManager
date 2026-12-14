import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      // The Node server serves exactly this directory at the site root.
      outDir: 'server/public',
      emptyOutDir: true,
    },
    server: {
      // Development only. Production is served by server/server.cjs on port 3000.
      port: 5173,
      host: '0.0.0.0',
      proxy: {
        '/api': 'http://127.0.0.1:3000',
      },
    },
  };
});
