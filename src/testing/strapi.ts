import type { Core } from '@strapi/types'
import { vi } from 'vitest'
import type { PluginConfig } from '../config/schema.ts'

/**
 * Default plugin configuration used by the mocked strapi instance.
 * Mirrors the defaults from `src/config/index.ts`.
 */
export const defaultTestConfig: PluginConfig = {
  blurSize: 8,
  format: 'webp',
  generationChunkSize: 4,
  regenerateOnStart: false,
  generateMissingOnStart: true,
}

export type MockStrapiOptions = {
  config?: Partial<PluginConfig>
  publicDir?: string
  service?: Record<string, unknown>
  uploadFileAttributes?: Record<string, unknown>
}

/**
 * Creates a minimal mocked strapi instance, following the strapi unit testing
 * approach of only mocking the parts of the strapi object that are used by
 * the code under test.
 *
 * https://docs.strapi.io/cms/testing
 */
export const createMockStrapi = ({
  config = {},
  publicDir = '/public',
  service = {},
  uploadFileAttributes = {},
}: MockStrapiOptions = {}) => {
  const pluginConfig: PluginConfig = { ...defaultTestConfig, ...config }

  const query = {
    findMany: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue({}),
  }

  const plugins: Record<string, unknown> = {
    'strapi-nextjs-blurhash': {
      service: vi.fn(() => {
        return service
      }),
    },
    upload: {
      contentTypes: {
        file: {
          attributes: uploadFileAttributes,
        },
      },
    },
  }

  const mock = {
    dirs: { static: { public: publicDir } },
    config: {
      get: vi.fn((key: string) => {
        return key === 'plugin::strapi-nextjs-blurhash'
          ? pluginConfig
          : undefined
      }),
    },
    log: {
      silly: vi.fn(),
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    plugin: vi.fn((name: string) => {
      return plugins[name]
    }),
    db: {
      query: vi.fn(() => {
        return query
      }),
      lifecycles: {
        subscribe: vi.fn(),
      },
    },
  }

  return {
    strapi: mock as unknown as Core.Strapi,
    mock: mock,
    query: query,
    pluginConfig: pluginConfig,
  }
}
