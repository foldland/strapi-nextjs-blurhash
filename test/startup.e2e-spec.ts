import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PluginConfig } from '../src/config/schema.ts'
import {
  cleanupFiles,
  clearBlurhash,
  getFile,
  type StrapiFile,
  setBlurhash,
  startStrapi,
  stopStrapi,
  type TestApp,
  uploadFile,
} from '../src/testing/app.ts'
import { getImageFile, getSquareFile } from '../src/testing/image.ts'

const STALE_BLURHASH = 'data:image/webp;base64,stale'

describe('startup (e2e)', () => {
  let app: TestApp
  let missing: Array<StrapiFile>
  let existing: StrapiFile

  /**
   * Prepares files with a missing and an outdated blurhash, then restarts
   * strapi with the given config.
   */
  const restartWith = async (config: Partial<PluginConfig>) => {
    await stopStrapi(app)
    app = await startStrapi(config)
  }

  beforeEach(async () => {
    app = await startStrapi()

    missing = await Promise.all([
      uploadFile(app, await getImageFile('test/sunset.jpg')),
      uploadFile(app, await getImageFile('test/sunset.jpg', 'png')),
      uploadFile(app, await getSquareFile()),
    ])
    for (const file of missing) {
      await clearBlurhash(app, file.id)
    }

    existing = await uploadFile(app, await getSquareFile())
    await setBlurhash(app, existing.id, STALE_BLURHASH)
  })

  afterEach(async () => {
    await cleanupFiles(app)
    await stopStrapi(app)
  })

  it('generates missing blurhashes on start', async () => {
    // smaller than the number of missing files to test chunking
    await restartWith({ generationChunkSize: 2 })

    for (const { id } of missing) {
      expect((await getFile(app, id)).blurhash).toMatch(
        /^data:image\/webp;base64,/
      )
    }
    expect((await getFile(app, existing.id)).blurhash).toStrictEqual(
      STALE_BLURHASH
    )
  })

  it('does not generate missing blurhashes when disabled', async () => {
    await restartWith({ generateMissingOnStart: false })

    for (const { id } of missing) {
      expect((await getFile(app, id)).blurhash).toBeNull()
    }
    expect((await getFile(app, existing.id)).blurhash).toStrictEqual(
      STALE_BLURHASH
    )
  })

  it('regenerates all blurhashes on start', async () => {
    await restartWith({
      generateMissingOnStart: false,
      regenerateOnStart: true,
    })

    for (const { id } of [...missing, existing]) {
      expect((await getFile(app, id)).blurhash).toMatch(
        /^data:image\/webp;base64,/
      )
    }
    expect((await getFile(app, existing.id)).blurhash).not.toStrictEqual(
      STALE_BLURHASH
    )
  })
})
