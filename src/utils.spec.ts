import { describe, expect, it } from 'vitest'
import { supportedMimeTypes } from './utils.ts'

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
