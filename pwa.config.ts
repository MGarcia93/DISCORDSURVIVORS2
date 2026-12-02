import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Installation only: no service worker, offline cache, or stale game/save version policy. */
export function gameInstallation(): Plugin {
  const manifest = JSON.stringify({
    id: '/', name: 'Discord Survivors 2', short_name: 'Survivors 2',
    start_url: '/', scope: '/', display: 'standalone', orientation: 'landscape',
    background_color: '#0b0713', theme_color: '#0b0713',
    icons: [
      { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  });
  // The approved pixel-art app icon, shipped at the exact sizes install and favicon use.
  const iconFiles = [
    { fileName: 'app-icon-512.png', size: '512x512' },
    { fileName: 'app-icon-192.png', size: '192x192' },
    { fileName: 'app-icon-32.png', size: '32x32' },
  ];
  const assets = [
    { fileName: 'app.webmanifest', source: manifest, type: 'application/manifest+json' },
    ...iconFiles.map(({ fileName }) => ({
      fileName,
      source: readFileSync(new URL(`./web/assets/${fileName}`, import.meta.url)),
      type: 'image/png',
    })),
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
          { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/app-icon-32.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', sizes: '192x192', href: '/app-icon-192.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'manifest', href: '/app.webmanifest' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'theme-color', content: '#0b0713' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'apple-mobile-web-app-capable', content: 'yes' }, injectTo: 'head' },
        ];
      },
    },
  };
}
