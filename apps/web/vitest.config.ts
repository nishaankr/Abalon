import { defineConfig } from 'vitest/config';

// Logic-only tests (no DOM, no Vite plugins).
export default defineConfig({ test: { include: ['test/**/*.test.ts'], environment: 'node' } });
