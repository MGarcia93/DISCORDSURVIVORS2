import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Installation only: no service worker, offline cache, or stale game/save version policy. */
export function gameInstallation(): Plugin {
  const manifest = JSON.stringify({
    id: '/', name: 'Discord Survivors 2', short_name: 'Survivors 2',
    start_url: '/', scope: '/', display: 'standalone', orientation: 'landscape',
    background_color: '#0b0713', theme_color: '#0b0713',
    icons: [{ src: '/app-icon.svg', sizes: '192x192 512x512 any', type: 'image/svg+xml', purpose: 'any' }],
  });
  // Reuse the approved portrait unmodified, with proportional fit inside a square icon.
  const portrait = readFileSync(new URL('./web/assets/portraits/negro.png', import.meta.url)).toString('base64');
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0b0713"/><image x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${portrait}"/></svg>`;
  const assets = [
    { fileName: 'app.webmanifest', source: manifest, type: 'application/manifest+json' },
    { fileName: 'app-icon.svg', source: icon, type: 'image/svg+xml' },
  ];
  return {
    name: 'game-installation',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const asset = assets.find((entry) => request.url?.split('?')[0] === `/${entry.fileName}`);
        if (!asset) return next();
        response.setHeader('Content-Type', asset.type);
        response.end(asset.source);
      });
    },
    generateBundle() {
      for (const asset of assets) this.emitFile({ type: 'asset', fileName: asset.fileName, source: asset.source });
    },
    transformIndexHtml: {
      order: 'post',
      handler() {
        return [
          { tag: 'link', attrs: { rel: 'manifest', href: '/app.webmanifest' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'theme-color', content: '#0b0713' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        ];
      },
    },
  };
}
