import 'dotenv/config';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    // The end-to-end tests share one test database, so they run one file at a time
    fileParallelism: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? '',
      // The tests empty this folder: never the one of the development photos
      PHOTOS_DIR: join(tmpdir(), 'tunivibe-test-photos'),
      API_PUBLIC_URL: 'http://localhost:4000',
    },
  },
});
