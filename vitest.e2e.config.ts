import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'e2e',
    environment: 'jsdom',
    setupFiles: ['e2e/setup.ts'],
    include: ['e2e/**/*.e2e.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'src/**'],
    css: false,
    clearMocks: true,
    testTimeout: 15000,
  },
});
