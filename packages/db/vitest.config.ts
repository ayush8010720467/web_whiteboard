import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Every spec file shares whiteboard_test and resets it — never run them concurrently.
    fileParallelism: false,
  },
});
