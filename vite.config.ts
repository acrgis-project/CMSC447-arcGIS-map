// The browser uses /api on the same origin as the map, including inside Docker.
import { defineConfig } from 'vite';

export default defineConfig({
  server: { proxy: { '/api': process.env.API_PROXY_TARGET || 'http://localhost:3001' } },
});
