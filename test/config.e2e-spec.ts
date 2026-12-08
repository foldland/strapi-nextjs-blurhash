import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cleanupFiles,
  getFile,
  getPluginConfig,
  startStrapi,
  stopStrapi,
  type TestApp,
  uploadFile,
} from '../src/testing/app.ts'
import { decodeDataUri, getImageFile } from '../src/testing/image.ts'

describe.for([
  { format: 'jpeg', expected: 'jpeg' },
  { format: 'png', expected: 'png' },
  { format: 'webp', expected: 'webp' },
  // sharp reports avif as its heif container
  { format: 'avif', expected: 'heif' },
] as const)('blur format $format (e2e)', ({ format, expected }) => {
  let app: TestApp

  beforeAll(async () => {
    app = await startStrapi({ format: format })
  })

  afterAll(async () => {
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it('loads the config from the app', () => {
    expect(getPluginConfig(app).format).toStrictEqual(format)
  })

  it(`uploading generates a ${format} blurhash`, async () => {
    const uploaded = await uploadFile(
      app,
      await getImageFile('test/sunset.jpg')
    )

    const { blurhash } = await getFile(app, uploaded.id)
    expect(blurhash).toMatch(new RegExp(`^data:image/${format};base64,`))

    const blur = await decodeDataUri(blurhash)
    expect(blur?.format).toStrictEqual(expected)
    expect(blur?.height).toStrictEqual(8) // default value
  })
})

describe.for([4, 8, 16, 32] as const)('blur size %i (e2e)', (size) => {
  let app: TestApp

  beforeAll(async () => {
    app = await startStrapi({ blurSize: size })
  })

  afterAll(async () => {
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it(`uploading generates a blurhash with height ${size}`, async () => {
    const uploaded = await uploadFile(
      app,
      await getImageFile('test/sunset.jpg')
    )

    const blur = await decodeDataUri((await getFile(app, uploaded.id)).blurhash)

    expect(blur?.format).toStrictEqual('webp') // default value
    expect(blur?.height).toStrictEqual(size)
    // keeps the aspect ratio of sunset.jpg (3471x5206)
    expect(blur?.width).toStrictEqual(Math.round((size * 3471) / 5206))
  })
})
