import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

/**
 * One project, two apps, one host:
 *   http://localhost:6060/          -> public KVR BEST website   (index.html,          src/site)
 *   http://localhost:6060/kvradmin  -> admin dashboard           (kvradmin/index.html, src/admin)
 * Deep links (e.g. /careers, /kvradmin/dashboard) fall back to the right app, in dev and in preview.
 */
const PORT = 6060;
const skip = (p: string) => /\.[a-z0-9]+$/i.test(p) || p.startsWith('/@') || p.startsWith('/src/') || p.startsWith('/node_modules/') || p.startsWith('/__');

const appRoutes = (preview: boolean) => (req: any, res: any, next: any) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const [path, query] = String(req.url || '/').split('?');
  const q = query ? `?${query}` : '';
  if (path === '/kvradmin') {
    res.statusCode = 302;
    res.setHeader('Location', `/kvradmin/${q}`);
    return res.end();
  }
  if (skip(path)) return next();
  if (path.startsWith('/kvradmin/')) {
    req.url = `/kvradmin/index.html${q}`;
  } else if (path !== '/') {
    // Preview: pages that were pre-rendered by the SEO step (e.g. /careers/index.html) are served as they are.
    if (preview && existsSync(resolve(__dirname, 'dist', path.replace(/^\//, ''), 'index.html'))) return next();
    req.url = `/index.html${q}`;
  }
  next();
};

const kvrRoutes = () => ({
  name: 'kvr-app-routes',
  configureServer(server: any) {
    server.middlewares.use(appRoutes(false));
  },
  configurePreviewServer(server: any) {
    server.middlewares.use(appRoutes(true));
  },
});

export default defineConfig({
  appType: 'mpa',
  plugins: [react(), kvrRoutes()],
  server: { port: PORT, strictPort: true, host: true },
  preview: { port: PORT, strictPort: true, host: true },
  build: {
    // The charts library (recharts) alone is ~550 kB; it is split out above and only loaded by the pages that use it.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Keep the heavy admin-only libraries (charts, maps) in their own files so no single bundle is oversized.
        manualChunks(id: string) {
          if (/node_modules\/(recharts|recharts-scale|d3-[^/]+|victory-vendor|decimal\.js-light|internmap)\//.test(id)) return 'admin-charts';
          if (/node_modules\/(leaflet|react-leaflet|@react-leaflet)\//.test(id)) return 'admin-maps';
        },
      },
      input: {
        site: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'kvradmin/index.html'),
      },
    },
  },
});
