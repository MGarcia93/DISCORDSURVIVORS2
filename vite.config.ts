import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { gameInstallation } from './pwa.config.js';
import { mapEditorSavePlugin } from './scripts/devMapEditorSave.js';

export default defineConfig({
  plugins: [gameInstallation(), mapEditorSavePlugin()],
  root: 'web',
  publicDir: false,
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: {
    outDir: '../dist-web',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'web/index.html'),
        map: resolve(import.meta.dirname, 'web/map.html'),
        dialogue: resolve(import.meta.dirname, 'web/dialogue.html'),
        cinematic: resolve(import.meta.dirname, 'web/cinematic.html'),
        tacticalBattle: resolve(import.meta.dirname, 'web/tactical-battle.html'),
      },
    },
  },
});
