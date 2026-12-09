import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['DATABASE_URL', 'SMTP_CONNECTION_URI', 'SMTP_FROM_NAME', 'SMTP_FROM_ADDRESS', 'ADMIN_NOTIFY_EMAIL']) {
    if (env[key] && !process.env[key]) {
      process.env[key] = env[key];
    }
  }

  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'api-dev-bridge',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (!req.url || (!req.url.startsWith('/api/db') && !req.url.startsWith('/api?'))) {
              return next();
            }
            if (!process.env.DATABASE_URL) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'API offline in static dev mode', useFallback: true }));
              return;
            }
            try {
              const urlObj = new URL(req.url, 'http://localhost');
              const query: Record<string, string> = {};
              urlObj.searchParams.forEach((v, k) => { query[k] = v; });

              let body: any = undefined;
              if (req.method === 'POST') {
                const rawBody = await new Promise<string>((resolve) => {
                  let data = '';
                  req.on('data', (chunk) => { data += chunk; });
                  req.on('end', () => resolve(data));
                });
                body = rawBody ? JSON.parse(rawBody) : {};
              }

              const mod = await server.ssrLoadModule('/api/db.ts');
              const mockReq = Object.assign(req, { query, body });
              const mockRes = {
                statusCode: 200,
                getHeader: (k: string) => res.getHeader(k),
                setHeader: (k: string, v: string | string[]) => res.setHeader(k, v),
                status(code: number) {
                  res.statusCode = code;
                  return mockRes;
                },
                json(payload: unknown) {
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(payload));
                  return mockRes;
                },
                end(payload?: string) {
                  res.end(payload);
                  return mockRes;
                },
              };
              await mod.default(mockReq, mockRes);
            } catch (err) {
              console.error('[Vite API Bridge] Error:', err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Local API bridge error' }));
            }
          });
        }
      }
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            mapbox: ['mapbox-gl'],
          },
        },
      },
    },
  };
});
