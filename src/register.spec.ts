import { describe, expect, it } from 'vitest'
import register from './register.ts'
import { createMockStrapi } from './testing/strapi.ts'

describe('register', () => {
  it('adds the blurhash attribute to the upload file content type', () => {
    const attributes: Record<string, unknown> = { url: { type: 'string' } }
    const { strapi, mock } = createMockStrapi({
      uploadFileAttributes: attributes,
    })

    register({ strapi: strapi })

    expect(mock.plugin).toHaveBeenCalledWith('upload')
    expect(attributes).toEqual({
      url: { type: 'string' },
      blurhash: { type: 'text' },
    })
  })
})
