import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Full parallel run (100+ files) slows tests 4-5x by CPU contention; the sim / snapshot tests need headroom.
    testTimeout: 20000,
  },
});
