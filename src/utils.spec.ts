import { describe, expect, it } from 'vitest'
import { getBlurSourceUrl, supportedMimeTypes } from './utils.ts'

describe('supportedMimeTypes', () => {
  it.each([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/tiff',
    'image/svg+xml',
  ])('supports %s', (mime) => {
    expect(supportedMimeTypes).toContain(mime)
  })

  it.each(['application/pdf', 'video/mp4', 'image/heic'])(
    'does not support %s',
    (mime) => {
      expect(supportedMimeTypes).not.toContain(mime)
    }
  )
})

describe('getBlurSourceUrl', () => {
  it('prefers the thumbnail', () => {
    expect(
      getBlurSourceUrl({
        url: '/uploads/image.png',
        formats: { thumbnail: { url: '/uploads/thumbnail_image.png' } },
      })
    ).toBe('/uploads/thumbnail_image.png')
  })

  it.each([
    ['no formats', undefined],
    ['null formats', null],
    ['no thumbnail', { small: { url: '/uploads/small_image.png' } }],
    ['null thumbnail', { thumbnail: null }],
    ['thumbnail without url', { thumbnail: {} }],
  ])('falls back to the original url with %s', (_, formats) => {
    expect(
      getBlurSourceUrl({ url: '/uploads/image.png', formats: formats })
    ).toBe('/uploads/image.png')
  })

  it('returns undefined without any url', () => {
    expect(getBlurSourceUrl({})).toBeUndefined()
  })
})
