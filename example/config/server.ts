import type { Core } from '@strapi/strapi'

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Server => {
  return {
    host: env('HOST', '0.0.0.0'),
    port: env.int('PORT', 1337),
    app: {
      keys: env.array('APP_KEYS'),
    },
    logger: {
      updates: {
        enabled: env.bool('STRAPI_UPDATE_CHECK', false),
      },
    },
  }
}

export default config
