import fs from 'node:fs/promises'
import sharp from 'sharp'

const DATA_URI_REGEX = /^data:(.+\/.+);base64,(.*)$/

/**
 * Decodes a blurhash data uri and returns the image metadata.
 */
export async function decodeDataUri(dataUri: string | null | undefined) {
  const matches = dataUri?.match(DATA_URI_REGEX)
  const data = matches?.[2]
  /* v8 ignore if -- @preserve */
  if (!data) {
    return
  }

  return await sharp(Buffer.from(data, 'base64')).metadata()
}

export type ImageFormat = 'avif' | 'gif' | 'jpeg' | 'png' | 'tiff' | 'webp'

export type UploadFile = {
  blob: Blob
  name: string
}

/**
 * Reads an image from disk, optionally converting it to another format.
 *
 * Converted images are scaled down to keep slow encoders (avif) fast.
 */
export async function getImageFile(
  path: string,
  format?: ImageFormat
): Promise<UploadFile> {
  if (!format) {
    const buffer = await fs.readFile(path)
    return {
      blob: new Blob([buffer], { type: 'image/jpeg' }),
      name: 'sunset.jpg',
    }
  }

  const buffer = await sharp(path)
    .autoOrient()
    .resize({ height: 512 })
    .toFormat(format)
    .timeout({ seconds: 10 })
    .toBuffer()

  return {
    blob: new Blob([new Uint8Array(buffer)], { type: `image/${format}` }),
    name: `sunset.${format}`,
  }
}

/**
 * Creates a square svg image.
 */
export function getSvgFile(): UploadFile {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#ff0000"/></svg>'

  return {
    blob: new Blob([svg], { type: 'image/svg+xml' }),
    name: 'square.svg',
  }
}

/**
 * Creates a solid color square png image.
 */
export async function getSquareFile(size = 64): Promise<UploadFile> {
  const buffer = await sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: { r: 0, g: 0, b: 255 },
    },
  })
    .png()
    .toBuffer()

  return {
    blob: new Blob([new Uint8Array(buffer)], { type: 'image/png' }),
    name: 'square.png',
  }
}

/**
 * Creates a plain text file, which is not supported by the plugin.
 */
export function getTextFile(): UploadFile {
  return {
    blob: new Blob(['hello world'], { type: 'text/plain' }),
    name: 'hello.txt',
  }
}
