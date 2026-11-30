import type { Core } from '@strapi/strapi'

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   */
  register: (_context: { strapi: Core.Strapi }) => {
    // noop
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   */
  bootstrap: (_context: { strapi: Core.Strapi }) => {
    // noop
  },
}
