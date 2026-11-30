import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    reporters: ['junit'],
    outputFile: {
      junit: './junit-report.xml',
    },
    environment: 'node',
    coverage: {
      reporter: ['text', 'json', 'html', 'cobertura'],
      exclude: ['src/testing/**/*.ts', 'test/**/*.ts', 'example/**'],
    },
    env: {
      NODE_ENV: 'test',
    },
    projects: [
      {
        extends: true,
        test: {
          include: ['**/*.spec.ts'],
          name: 'unit',
        },
      },
      {
        extends: true,
        test: {
          include: ['test/**/*.e2e-spec.ts'],
          // We test against a single strapi instance.
          fileParallelism: false,
          testTimeout: 20_000,
          name: 'e2e',
        },
      },
    ],
  },
})
