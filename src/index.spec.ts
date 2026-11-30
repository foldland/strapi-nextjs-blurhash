import { describe, expect, it } from 'vitest'
import bootstrap from './bootstrap.ts'
import config from './config/index.ts'
import destroy from './destroy.ts'
import plugin from './index.ts'
import register from './register.ts'
import services from './services/index.ts'

describe('plugin entry', () => {
  it('exposes the strapi server lifecycle and modules', () => {
    expect(plugin).toEqual({
      register: register,
      bootstrap: bootstrap,
      destroy: destroy,
      config: config,
      services: services,
    })
  })

  it('registers the blurhash service', () => {
    expect(services.blurhash).toBeTypeOf('function')
  })
})
