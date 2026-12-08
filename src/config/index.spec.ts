import { describe, expect, it } from 'vitest'
import config from './index.ts'
import { pluginConfigSchema } from './schema.ts'

describe('config', () => {
  describe('default', () => {
    it('returns the default plugin config', () => {
      expect(config.default({ _env: undefined })).toEqual({
        blurSize: 8,
        format: 'webp',
        generationChunkSize: 4,
        regenerateOnStart: false,
        generateMissingOnStart: true,
      })
    })

    it('passes validation', () => {
      expect(() => {
        return config.validator(config.default({ _env: undefined }))
      }).not.toThrow()
    })
  })

  describe('validator', () => {
    it('accepts an empty config', () => {
      expect(() => {
        return config.validator({})
      }).not.toThrow()
    })

    it.each(['jpeg', 'png', 'webp', 'avif'])('accepts format %s', (format) => {
      expect(() => {
        return config.validator({ format: format })
      }).not.toThrow()
    })

    it('rejects an unsupported format', () => {
      expect(() => {
        return config.validator({ format: 'gif' })
      }).toThrow()
    })

    it('rejects a non numeric blurSize', () => {
      expect(() => {
        return config.validator({ blurSize: 'large' })
      }).toThrow()
    })

    it('rejects a non numeric generationChunkSize', () => {
      expect(() => {
        return config.validator({ generationChunkSize: 'abc' })
      }).toThrow()
    })
  })
})

describe('pluginConfigSchema', () => {
  it('applies defaults for missing values', () => {
    expect(pluginConfigSchema.parse({})).toEqual({
      blurSize: 8,
      format: 'webp',
      generationChunkSize: 4,
      regenerateOnStart: false,
      generateMissingOnStart: true,
    })
  })

  it('coerces numeric strings (e.g. from env variables)', () => {
    const parsed = pluginConfigSchema.parse({
      blurSize: '12',
      generationChunkSize: '2',
    })

    expect(parsed.blurSize).toBe(12)
    expect(parsed.generationChunkSize).toBe(2)
  })

  it('coerces truthy values to booleans', () => {
    const parsed = pluginConfigSchema.parse({
      regenerateOnStart: 1,
      generateMissingOnStart: 0,
    })

    expect(parsed.regenerateOnStart).toBe(true)
    expect(parsed.generateMissingOnStart).toBe(false)
  })
})
