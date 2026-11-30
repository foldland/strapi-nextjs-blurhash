import type { Core } from '@strapi/strapi'

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Plugin => {
  return {
    'strapi-nextjs-blurhash': {
      enabled: true,
      // All options are optional, these are the defaults.
      // The env variables are used by the e2e tests.
      config: {
        blurSize: env.int('BLURHASH_BLUR_SIZE', 8),
        format: env('BLURHASH_FORMAT', 'webp'),
        generationChunkSize: env.int('BLURHASH_GENERATION_CHUNK_SIZE', 4),
        regenerateOnStart: env.bool('BLURHASH_REGENERATE_ON_START', false),
        generateMissingOnStart: env.bool(
          'BLURHASH_GENERATE_MISSING_ON_START',
          true
        ),
      },
    },
  }
}

export default config
