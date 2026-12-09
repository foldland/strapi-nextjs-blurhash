import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import p from 'node:path'
import sharp from 'sharp'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import type { MockStrapiOptions } from '../testing/strapi.ts'
import { createMockStrapi } from '../testing/strapi.ts'
import { supportedMimeTypes } from '../utils.ts'
import blurhash from './blurhash.ts'

const setup = (options: MockStrapiOptions = {}) => {
  const ctx = createMockStrapi(options)
  const service = blurhash({ strapi: ctx.strapi })

  return { ...ctx, service: service }
}

const decode = (dataUrl: string) => {
  const [, base64] = dataUrl.split(',')
  return sharp(Buffer.from(base64 as string, 'base64')).metadata()
}

describe('blurhash service', () => {
  let publicDir: string

  beforeAll(async () => {
    publicDir = await mkdtemp(p.join(tmpdir(), 'blurhash-'))
    await mkdir(p.join(publicDir, 'uploads'))

    await sharp({
      create: {
        width: 64,
        height: 32,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .png()
      .toFile(p.join(publicDir, 'uploads', 'image.png'))
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterAll(async () => {
    await rm(publicDir, { recursive: true, force: true })
  })

  describe('generate', () => {
    it('generates a base64 data url in the configured format', async () => {
      const { service } = setup({ publicDir: publicDir })

      const result = await service.generate('/uploads/image.png')

      expect(result).toMatch(/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/)
      expect((await decode(result as string)).format).toBe('webp')
    })

    it.each(['jpeg', 'png', 'avif'] as const)(
      'respects the %s format',
      async (format) => {
        const { service } = setup({
          publicDir: publicDir,
          config: { format: format },
        })

        const result = await service.generate('/uploads/image.png')

        expect(result?.startsWith(`data:image/${format};base64,`)).toBe(true)
        const metadata = await decode(result as string)
        expect(metadata.format).toBe(format === 'avif' ? 'heif' : format)
      }
    )

    it('resizes to blurSize while keeping the aspect ratio', async () => {
      const { service } = setup({
        publicDir: publicDir,
        config: { blurSize: 4, format: 'png' },
      })

      const result = await service.generate('/uploads/image.png')
      const metadata = await decode(result as string)

      expect(metadata.height).toBe(4)
      expect(metadata.width).toBe(8)
    })

    it('resolves the url relative to the public directory', async () => {
      const { service, mock } = setup({ publicDir: publicDir })

      await service.generate('/uploads/image.png')

      expect(mock.log.error).not.toHaveBeenCalled()
      expect(mock.log.silly).toHaveBeenCalledWith(
        expect.stringContaining('for image /uploads/image.png')
      )
    })

    it('warns and returns undefined for a non string url', async () => {
      const { service, mock } = setup({ publicDir: publicDir })

      const result = await service.generate(undefined as unknown as string)

      expect(result).toBeUndefined()
      expect(mock.log.warn).toHaveBeenCalledWith(
        'blurhash: invalid blurhash url undefined undefined'
      )
    })

    it('logs and returns undefined when the image cannot be processed', async () => {
      const { service, mock } = setup({ publicDir: publicDir })

      const result = await service.generate('/uploads/missing.png')

      expect(result).toBeUndefined()
      expect(mock.log.error).toHaveBeenCalledWith(
        'blurhash: Error generating blurhash.',
        { error: expect.any(Error) }
      )
    })
  })

  describe('generateMissing', () => {
    const images: Array<{
      id: number
      url: string
      formats?: { thumbnail?: { url: string } } | null
    }> = [
      { id: 1, url: '/uploads/1.png' },
      { id: 2, url: '/uploads/2.png', formats: null },
      { id: 3, url: '/uploads/3.png', formats: {} },
    ]

    const setupGenerateMissing = (options: MockStrapiOptions = {}) => {
      const pluginService = {
        generate: vi.fn(async (url: string) => {
          return `blur:${url}`
        }),
      }
      const ctx = setup({ ...options, service: pluginService })
      ctx.query.findMany.mockResolvedValue(images)

      return { ...ctx, pluginService: pluginService }
    }

    it('queries supported images without a blurhash', async () => {
      const { service, mock, query } = setupGenerateMissing()

      await service.generateMissing()

      expect(mock.db.query).toHaveBeenCalledWith('plugin::upload.file')
      expect(query.findMany).toHaveBeenCalledWith({
        select: ['id', 'url', 'formats'],
        where: {
          mime: supportedMimeTypes,
          blurhash: { $null: true },
        },
      })
      expect(mock.log.info).toHaveBeenCalledWith(
        'blurhash: generate missing blurs'
      )
    })

    it('queries all supported images when regenerateOnStart is enabled', async () => {
      const { service, mock, query } = setupGenerateMissing({
        config: { regenerateOnStart: true },
      })

      await service.generateMissing()

      expect(query.findMany).toHaveBeenCalledWith({
        select: ['id', 'url', 'formats'],
        where: {
          mime: supportedMimeTypes,
          blurhash: {},
        },
      })
      expect(mock.log.info).toHaveBeenCalledWith(
        'blurhash: regenerating all blurs'
      )
      expect(mock.log.info).toHaveBeenCalledWith(
        'blurhash: all blurs re generated'
      )
    })

    it('generates and stores a blurhash for every image', async () => {
      const { service, query, pluginService } = setupGenerateMissing()

      await service.generateMissing()

      expect(pluginService.generate).toHaveBeenCalledTimes(images.length)
      for (const { id, url } of images) {
        expect(pluginService.generate).toHaveBeenCalledWith(url)
        expect(query.update).toHaveBeenCalledWith({
          where: { id: id },
          data: { blurhash: `blur:${url}` },
        })
      }
    })

    it('generates from the thumbnail when available', async () => {
      const { service, query, pluginService } = setupGenerateMissing()
      query.findMany.mockResolvedValue([
        {
          id: 4,
          url: '/uploads/4.png',
          formats: { thumbnail: { url: '/uploads/thumbnail_4.png' } },
        },
      ])

      await service.generateMissing()

      expect(pluginService.generate).toHaveBeenCalledWith(
        '/uploads/thumbnail_4.png'
      )
      expect(query.update).toHaveBeenCalledWith({
        where: { id: 4 },
        data: { blurhash: 'blur:/uploads/thumbnail_4.png' },
      })
    })

    it('processes images in chunks of generationChunkSize', async () => {
      const { service, query, pluginService } = setupGenerateMissing({
        config: { generationChunkSize: 2 },
      })

      let running = 0
      let maxRunning = 0
      pluginService.generate.mockImplementation(async (url: string) => {
        running += 1
        maxRunning = Math.max(maxRunning, running)
        await new Promise((resolve) => {
          return setTimeout(resolve, 5)
        })
        running -= 1
        return `blur:${url}`
      })

      await service.generateMissing()

      expect(maxRunning).toBe(2)
      expect(query.update).toHaveBeenCalledTimes(images.length)
    })

    it('does nothing when no images are missing', async () => {
      const { service, query, pluginService } = setupGenerateMissing()
      query.findMany.mockResolvedValue([])

      await service.generateMissing()

      expect(pluginService.generate).not.toHaveBeenCalled()
      expect(query.update).not.toHaveBeenCalled()
    })
  })
})
