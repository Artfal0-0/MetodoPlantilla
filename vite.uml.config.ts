import { defineConfig, type Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

/**
 * Lightweight zero-dependency real-time relay plugin running on port 5175
 * for the clean 2D UML Diagram.
 */
function uml2dSyncPlugin(): Plugin {
  let latestStateJson = '';
  const clients = new Set<ServerResponse>();

  return {
    name: 'uml2d-realtime-sync',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next) => {
        const urlPath = (req.url || '/').split('?')[0];

        if (urlPath === '/' || urlPath === '/index.html') {
          req.url = '/diagram-uml.html';
          return next();
        }

        if (!urlPath.startsWith('/api/')) {
          return next();
        }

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
  plugins: [uml2dSyncPlugin()],
  server: {
    host: true,
    port: 5175,
    strictPort: true,
    open: false,
  },
  build: {
    outDir: 'dist-uml',
    rollupOptions: {
      input: 'diagram-uml.html',
    },
  },
});
