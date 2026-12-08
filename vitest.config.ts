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
          // Loads the database connection for the example project.
          setupFiles: 'dotenv/config',
          // Compiles the typescript example project.
          globalSetup: 'src/testing/global-setup.ts',
          // We test against a single database.
          fileParallelism: false,
          testTimeout: 20_000,
          // Booting strapi takes a few seconds.
          hookTimeout: 60_000,
          name: 'e2e',
        },
      },
    ],
  },
})
