import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      exclude: ['src/main.js'],   // DOM bootstrap; exercised by the browser smoke check instead
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
