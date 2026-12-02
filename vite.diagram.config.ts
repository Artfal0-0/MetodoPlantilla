import { defineConfig, type Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

/**
 * Lightweight zero-dependency real-time relay plugin running on the Diagram Vite server (port 5174).
 * Accepts POST /api/state from the 4-house app (port 5173, CORS-enabled) and broadcasts
 * live updates to all connected 3D Diagram tabs via Server-Sent Events (GET /api/events).
 */
function diagramSyncPlugin(): Plugin {
  let latestStateJson = '';
  const clients = new Set<ServerResponse>();

  return {
    name: 'diagram-realtime-sync',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next) => {
        const urlPath = (req.url || '/').split('?')[0];

        // Rewrite root "/" on port 5174 to serve diagram.html cleanly
        if (urlPath === '/' || urlPath === '/index.html') {
          req.url = '/diagram.html';
          return next();
        }

        if (!urlPath.startsWith('/api/')) {
          return next();
        }

        // CORS headers so localhost:5173 / 127.0.0.1:5173 can POST state seamlessly
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        if (urlPath === '/api/state' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.statusCode = 200;
          res.end(latestStateJson || 'null');
          return;
        }

        if (urlPath === '/api/state' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            latestStateJson = body;
            const sseFrame = `data: ${body}\n\n`;
            clients.forEach((client) => {
              try {
                client.write(sseFrame);
              } catch {
                clients.delete(client);
              }
            });
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end('{"ok":true}');
          });
          return;
        }

        if (urlPath === '/api/events' && req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          });
          // Flush headers & send initial SSE comment immediately so EventSource fires onopen right away
          res.flushHeaders?.();
          res.write(': connected\n\n');

          if (latestStateJson) {
            res.write(`data: ${latestStateJson}\n\n`);
          }

          clients.add(res);
          const keepAlive = setInterval(() => {
            try {
              res.write(': ping\n\n');
            } catch {
              clearInterval(keepAlive);
              clients.delete(res);
            }
          }, 15000);

          req.on('close', () => {
            clearInterval(keepAlive);
            clients.delete(res);
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [diagramSyncPlugin()],
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    open: false,
  },
  build: {
    outDir: 'dist-diagram',
    rollupOptions: {
      input: 'diagram.html',
    },
  },
});
