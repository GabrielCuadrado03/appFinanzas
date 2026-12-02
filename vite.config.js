import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    proxy: {
      '/api/dashboard': {
        target: 'http://127.0.0.1:5001',
        rewrite: () => '/demo-pulso/us-central1/dashboard',
      },
      '/api/transactions': 'http://127.0.0.1:5000',
    },
  },
});
