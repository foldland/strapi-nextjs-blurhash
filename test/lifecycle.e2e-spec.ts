import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cleanupFiles,
  getFile,
  replaceFile,
  startStrapi,
  stopStrapi,
  type TestApp,
  uploadFile,
} from '../src/testing/app.ts'
import {
  decodeDataUri,
  getImageFile,
  getSquareFile,
} from '../src/testing/image.ts'

describe('lifecycles (e2e)', () => {
  let app: TestApp

  beforeAll(async () => {
    app = await startStrapi()
  })

  afterAll(async () => {
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it('replacing a file regenerates the blurhash', async () => {
    const uploaded = await uploadFile(
      app,
      await getImageFile('test/sunset.jpg')
    )

    await replaceFile(app, uploaded.id, await getSquareFile())

    const file = await getFile(app, uploaded.id)
    expect(file.blurhash).not.toStrictEqual(uploaded.blurhash)

    const blur = await decodeDataUri(file.blurhash)
    expect(blur?.height).toStrictEqual(8)
    expect(blur?.width).toStrictEqual(8)
  })

  it('updating the file info keeps the blurhash', async () => {
    const uploaded = await uploadFile(
      app,
      await getImageFile('test/sunset.jpg')
    )

    await app.strapi
      .plugin('upload')
      .service('upload')
      .updateFileInfo(uploaded.id, {
        name: 'renamed.jpg',
        alternativeText: 'A sunset',
      })

    const file = await getFile(app, uploaded.id)
    expect(file.name).toStrictEqual('renamed.jpg')
    expect(file.blurhash).toStrictEqual(uploaded.blurhash)
  })
})
