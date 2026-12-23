import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site under /training-plan-tracker/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/training-plan-tracker/',
  build: { target: 'es2020' },
  test: { include: ['tests/**/*.test.ts'] },
});
