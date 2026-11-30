import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cleanupFiles,
  type StrapiFile,
  startStrapi,
  stopStrapi,
  type TestApp,
  uploadFile,
} from '../src/testing/app.ts'
import { decodeDataUri, getImageFile } from '../src/testing/image.ts'

type Article = {
  documentId: string
  title: string
  cover: StrapiFile | null
}

describe('content types (e2e)', () => {
  let app: TestApp

  const request = async <T>(path: string, init: RequestInit = {}) => {
    const response = await fetch(`${app.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${app.apiToken}`,
        'Content-Type': 'application/json',
      },
    })
    expect(response.ok).toBe(true)
    return ((await response.json()) as { data: T }).data
  }

  beforeAll(async () => {
    app = await startStrapi()
  })

  afterAll(async () => {
    await app.strapi.db.query('api::article.article').deleteMany({})
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it('exposes the blurhash of populated media', async () => {
    const cover = await uploadFile(app, await getImageFile('test/sunset.jpg'))

    const created = await request<Article>('/api/articles', {
      method: 'POST',
      body: JSON.stringify({ data: { title: 'Sunset', cover: cover.id } }),
    })

    // like a next.js frontend would fetch it
    const article = await request<Article>(
      `/api/articles/${created.documentId}?populate=cover`
    )

    expect(article.cover?.blurhash).toStrictEqual(cover.blurhash)

    const blur = await decodeDataUri(article.cover?.blurhash)
    expect(blur?.format).toStrictEqual('webp')
    expect(blur?.height).toStrictEqual(8)
  })
})
