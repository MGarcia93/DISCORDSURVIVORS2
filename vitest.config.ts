import { defineConfig } from 'vitest/config';

// Keep domain/console tests at the repository root, independent of Vite's browser root.
export default defineConfig({ root: '.' });
