import { beforeEach, describe, expect, it, vi } from 'vitest'
import bootstrap from './bootstrap.ts'
import type { PluginConfig } from './config/schema.ts'
import { createMockStrapi } from './testing/strapi.ts'

type Handler = (event: { params: { data?: unknown } }) => Promise<void>

const setup = async (config: Partial<PluginConfig> = {}) => {
  const service = {
    generate: vi.fn().mockResolvedValue('data:image/webp;base64,AAAA'),
    generateMissing: vi.fn().mockResolvedValue(undefined),
  }
  const ctx = createMockStrapi({ config: config, service: service })

  await bootstrap({ strapi: ctx.strapi })

  const subscription = ctx.mock.db.lifecycles.subscribe.mock.calls[0]?.[0] as {
    models: Array<string>
    beforeCreate: Handler
    beforeUpdate: Handler
  }

  return { ...ctx, service: service, subscription: subscription }
}

describe('bootstrap', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('generate missing on start', () => {
    it('generates missing blurhashes by default', async () => {
      const { service } = await setup()

      expect(service.generateMissing).toHaveBeenCalledOnce()
    })

    it('regenerates when regenerateOnStart is enabled', async () => {
      const { service } = await setup({
        generateMissingOnStart: false,
        regenerateOnStart: true,
      })

      expect(service.generateMissing).toHaveBeenCalledOnce()
    })

    it('skips generation when both options are disabled', async () => {
      const { service } = await setup({
        generateMissingOnStart: false,
        regenerateOnStart: false,
      })

      expect(service.generateMissing).not.toHaveBeenCalled()
    })

    it('generates before subscribing to lifecycles', async () => {
      const { service, mock } = await setup()

      const [generateOrder] = service.generateMissing.mock.invocationCallOrder
      const [subscribeOrder] =
        mock.db.lifecycles.subscribe.mock.invocationCallOrder

      expect(generateOrder).toBeLessThan(subscribeOrder as number)
    })
  })

  describe('lifecycles', () => {
    it('subscribes to upload file create and update', async () => {
      const { subscription } = await setup()

      expect(subscription.models).toEqual(['plugin::upload.file'])
      expect(subscription.beforeCreate).toBeTypeOf('function')
      expect(subscription.beforeUpdate).toBe(subscription.beforeCreate)
    })

    it('sets the blurhash for supported images', async () => {
      const { subscription, service } = await setup()
      const data = { id: 1, url: '/uploads/image.png', mime: 'image/png' }

      await subscription.beforeCreate({ params: { data: data } })

      expect(service.generate).toHaveBeenCalledWith('/uploads/image.png')
      expect(data).toHaveProperty('blurhash', 'data:image/webp;base64,AAAA')
    })

    it('generates the blurhash from the thumbnail when available', async () => {
      const { subscription, service } = await setup()
      const data = {
        id: 1,
        url: '/uploads/image.png',
        mime: 'image/png',
        formats: { thumbnail: { url: '/uploads/thumbnail_image.png' } },
      }

      await subscription.beforeCreate({ params: { data: data } })

      expect(service.generate).toHaveBeenCalledWith(
        '/uploads/thumbnail_image.png'
      )
      expect(data).toHaveProperty('blurhash', 'data:image/webp;base64,AAAA')
    })

    it.each([
      ['no data', undefined],
      ['no url', { id: 1, mime: 'image/png' }],
      ['no mime type', { id: 1, url: '/uploads/file' }],
      [
        'unsupported mime type',
        { id: 1, url: '/uploads/doc.pdf', mime: 'application/pdf' },
      ],
    ])('ignores events with %s', async (_, data) => {
      const { subscription, service, mock } = await setup()

      await subscription.beforeUpdate({ params: { data: data } })

      expect(service.generate).not.toHaveBeenCalled()
      expect(mock.log.debug).toHaveBeenCalledWith(
        'blurhash: upload event has insufficient data.',
        { data: data }
      )
    })
  })
})
