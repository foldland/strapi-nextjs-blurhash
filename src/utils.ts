/**
 * Input formats supported by sharp.
 *
 * https://sharp.pixelplumbing.com/#formats
 */
export const supportedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/tiff',
  'image/svg+xml',
]

type BlurSource = {
  url?: string
  formats?: Record<string, { url?: string } | null | undefined> | null
}

/**
 * Returns the url of the smallest available version of the image to generate
 * the blur from.
 *
 * Strapi generates a thumbnail (max 245x156) for most uploaded images, which
 * is much cheaper to decode than the original and still way above the blur
 * size. Falls back to the original image if no thumbnail exists (e.g. svg,
 * small images or when thumbnails are disabled).
 */
export const getBlurSourceUrl = ({
  url,
  formats,
}: BlurSource): string | undefined => {
  return formats?.thumbnail?.url ?? url
}
