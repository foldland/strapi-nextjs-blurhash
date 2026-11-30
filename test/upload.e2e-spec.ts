import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cleanupFiles,
  getFile,
  startStrapi,
  stopStrapi,
  type TestApp,
  uploadFile,
} from '../src/testing/app.ts'
import {
  decodeDataUri,
  getImageFile,
  getSvgFile,
  getTextFile,
} from '../src/testing/image.ts'

describe('upload (e2e)', () => {
  let app: TestApp

  beforeAll(async () => {
    app = await startStrapi()
  })

  afterAll(async () => {
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it('exposes the blurhash in the upload response and the content api', async () => {
    const uploaded = await uploadFile(
      app,
      await getImageFile('test/sunset.jpg')
    )

    expect(uploaded.blurhash).toMatch(/^data:image\/webp;base64,/)

    const file = await getFile(app, uploaded.id)
    expect(file.blurhash).toStrictEqual(uploaded.blurhash)
  })

  it.for([undefined, 'jpeg', 'png', 'webp', 'gif', 'tiff', 'avif'] as const)(
    'uploading %s generates a blurhash',
    async (format) => {
      const uploaded = await uploadFile(
        app,
        await getImageFile('test/sunset.jpg', format)
      )

      const { blurhash } = await getFile(app, uploaded.id)
      const blur = await decodeDataUri(blurhash)

      // default config
      expect(blur?.format).toStrictEqual('webp')
      expect(blur?.height).toStrictEqual(8)
      // sunset.jpg is portrait (3471x5206)
      expect(blur?.width).toStrictEqual(5)
    }
  )

  it('uploading svg generates a blurhash', async () => {
    const uploaded = await uploadFile(app, getSvgFile())

    const blur = await decodeDataUri((await getFile(app, uploaded.id)).blurhash)

    expect(blur?.format).toStrictEqual('webp')
    expect(blur?.height).toStrictEqual(8)
    expect(blur?.width).toStrictEqual(8)
  })

  it('uploading an unsupported file does not generate a blurhash', async () => {
    const uploaded = await uploadFile(app, getTextFile())

    expect(uploaded.mime).toStrictEqual('text/plain')
    expect((await getFile(app, uploaded.id)).blurhash).toBeNull()
  })
})
