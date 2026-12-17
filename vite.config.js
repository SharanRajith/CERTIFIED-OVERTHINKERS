import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createWorkersAiMiddleware } from './server/workersAiHandler.js';

function workersAiPlugin() {
  const middleware = createWorkersAiMiddleware(process.cwd());
  return {
    name: 'rejoin-workers-ai-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), workersAiPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
