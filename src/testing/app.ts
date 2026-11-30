/** biome-ignore-all lint/style/noProcessEnv: Testing only */
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import process from 'node:process'
import type { Core } from '@strapi/types'
import type { PluginConfig } from '../config/schema.ts'
import type { UploadFile } from './image.ts'

/**
 * Example strapi project, it installs the plugin (`dist`) as a workspace
 * dependency, just like a real project would.
 */
export const APP_DIR = path.resolve(process.cwd(), 'example')
export const DIST_DIR = path.join(APP_DIR, 'dist')

/**
 * Strapi is loaded with node's require from the example project instead of
 * vite, its esm build does not work with vite's module resolution (cjs only
 * lodash imports). This also matches how strapi loads itself and the plugin
 * at runtime.
 */
const { compileStrapi, createStrapi } = createRequire(
  path.join(APP_DIR, 'package.json')
)('@strapi/strapi') as typeof import('@strapi/strapi')

/**
 * Environment of the example project during the tests.
 * Values that are already set (e.g. through `.env`) take precedence.
 */
const APP_ENV: Record<string, string> = {
  HOST: '127.0.0.1',
  // random free port, the tests read the actual address from the server
  PORT: '0',
  // the admin panel is not built for the tests, only the admin api is used
  SERVE_ADMIN_PANEL: 'false',
  STRAPI_TELEMETRY_DISABLED: 'true',
  APP_KEYS: 'e2e-key-a,e2e-key-b',
  API_TOKEN_SALT: 'e2e-api-token-salt',
  ADMIN_JWT_SECRET: 'e2e-admin-jwt-secret',
  TRANSFER_TOKEN_SALT: 'e2e-transfer-token-salt',
  ENCRYPTION_KEY: 'e2e-encryption-key',
}

/**
 * Compiles the typescript example project to `example/dist`.
 */
export async function compileApp() {
  await compileStrapi({ appDir: APP_DIR })
}

const PLUGIN_UID = 'plugin::strapi-nextjs-blurhash'
const FILE_UID = 'plugin::upload.file'

const CONFIG_ENV: Record<keyof PluginConfig, string> = {
  blurSize: 'BLURHASH_BLUR_SIZE',
  format: 'BLURHASH_FORMAT',
  generationChunkSize: 'BLURHASH_GENERATION_CHUNK_SIZE',
  regenerateOnStart: 'BLURHASH_REGENERATE_ON_START',
  generateMissingOnStart: 'BLURHASH_GENERATE_MISSING_ON_START',
}

export type StrapiFile = {
  id: number
  documentId: string
  name: string
  mime: string
  url: string
  blurhash: string | null
}

export type TestApp = {
  strapi: Core.Strapi
  baseUrl: string
  apiToken: string
  adminToken: string
}

type Listeners = Map<string | symbol, Array<(...args: Array<unknown>) => void>>

let processListeners: Listeners | undefined

function snapshotListeners(): Listeners {
  return new Map(
    process.eventNames().map((event) => {
      return [
        event,
        process.listeners(event as NodeJS.Signals) as Array<
          (...args: Array<unknown>) => void
        >,
      ]
    })
  )
}

/**
 * Plugin config is passed through env variables to `example/config/plugins.ts`
 * so it goes through the same config loading and validation as in a real app.
 */
function applyConfig(config: Partial<PluginConfig>) {
  for (const [key, envName] of Object.entries(CONFIG_ENV)) {
    const value = config[key as keyof PluginConfig]
    if (value === undefined) {
      delete process.env[envName]
    } else {
      process.env[envName] = String(value)
    }
  }
}

async function createAdminToken(strapi: Core.Strapi, baseUrl: string) {
  const email = `e2e-${randomUUID()}@example.com`
  const password = `E2e-${randomUUID()}`
  const superAdmin = await strapi.service('admin::role').getSuperAdmin()

  await strapi.service('admin::user').create({
    email: email,
    firstname: 'e2e',
    password: password,
    isActive: true,
    roles: [superAdmin.id],
  })

  const response = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, password: password }),
  })
  /* v8 ignore if -- @preserve */
  if (!response.ok) {
    throw new Error(`admin login failed: ${await response.text()}`)
  }

  const { data } = (await response.json()) as { data: { token: string } }
  return data.token
}

/**
 * Starts a real strapi instance with the plugin enabled.
 *
 * Follows the strapi testing guide: the app is loaded in-process and
 * exercised through its HTTP api.
 *
 * https://docs.strapi.io/cms/testing
 */
export async function startStrapi(
  config: Partial<PluginConfig> = {}
): Promise<TestApp> {
  for (const [name, value] of Object.entries(APP_ENV)) {
    process.env[name] ??= value
  }
  applyConfig(config)
  processListeners = snapshotListeners()

  const strapi = await createStrapi({
    appDir: APP_DIR,
    distDir: DIST_DIR,
  }).load()
  await strapi.listen()

  const { port } = strapi.server.httpServer.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${port}`

  const { accessKey } = await strapi.service('admin::api-token').create({
    name: `e2e-${randomUUID()}`,
    type: 'full-access',
    lifespan: null,
  })

  return {
    strapi: strapi,
    baseUrl: baseUrl,
    apiToken: accessKey,
    adminToken: await createAdminToken(strapi, baseUrl),
  }
}

/**
 * Stops the strapi instance.
 *
 * `strapi.destroy()` calls `process.removeAllListeners()`, which would also
 * remove the listeners vitest uses to talk to its worker. Only the listeners
 * strapi added are removed instead.
 */
export async function stopStrapi(app: TestApp) {
  const removeAllListeners = process.removeAllListeners
  process.removeAllListeners = () => {
    return process
  }

  try {
    await app.strapi.db.query('admin::api-token').deleteMany({})
    await app.strapi.db.query('admin::user').deleteMany({})
    await app.strapi.destroy()
  } finally {
    process.removeAllListeners = removeAllListeners
  }

  for (const event of process.eventNames()) {
    const before = processListeners?.get(event) ?? []
    for (const listener of process.listeners(event as NodeJS.Signals)) {
      if (!before.includes(listener as (...args: Array<unknown>) => void)) {
        process.removeListener(event, listener)
      }
    }
  }
}

/**
 * Uploads a file through the content api (`POST /api/upload`).
 */
export async function uploadFile(
  app: TestApp,
  file: UploadFile
): Promise<StrapiFile> {
  const form = new FormData()
  form.append('files', file.blob, file.name)

  const response = await fetch(`${app.baseUrl}/api/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${app.apiToken}` },
    body: form,
  })
  /* v8 ignore if -- @preserve */
  if (!response.ok) {
    throw new Error(`upload failed: ${await response.text()}`)
  }

  const [uploaded] = (await response.json()) as Array<StrapiFile>
  return uploaded as StrapiFile
}

/**
 * Replaces the file of an existing upload through the admin api
 * (`POST /upload?id=`), like the media library does.
 */
export async function replaceFile(
  app: TestApp,
  id: number,
  file: UploadFile
): Promise<StrapiFile> {
  const form = new FormData()
  form.append('files', file.blob, file.name)

  const response = await fetch(`${app.baseUrl}/upload?id=${id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${app.adminToken}` },
    body: form,
  })
  /* v8 ignore if -- @preserve */
  if (!response.ok) {
    throw new Error(`replace failed: ${await response.text()}`)
  }

  return (await response.json()) as StrapiFile
}

/**
 * Fetches a file through the content api (`GET /api/upload/files/:id`).
 */
export async function getFile(app: TestApp, id: number): Promise<StrapiFile> {
  const response = await fetch(`${app.baseUrl}/api/upload/files/${id}`, {
    headers: { Authorization: `Bearer ${app.apiToken}` },
  })
  /* v8 ignore if -- @preserve */
  if (!response.ok) {
    throw new Error(`get file failed: ${await response.text()}`)
  }

  return (await response.json()) as StrapiFile
}

/**
 * Removes the blurhash directly in the database, bypassing the plugin.
 */
export async function clearBlurhash(app: TestApp, id: number) {
  await app.strapi.db.query(FILE_UID).update({
    where: { id: id },
    data: { blurhash: null },
  })
}

/**
 * Overwrites the blurhash directly in the database.
 */
export async function setBlurhash(app: TestApp, id: number, blurhash: string) {
  await app.strapi.db.query(FILE_UID).update({
    where: { id: id },
    data: { blurhash: blurhash },
  })
}

/**
 * Deletes all uploaded files, including the files on disk.
 */
export async function cleanupFiles(app: TestApp) {
  const upload = app.strapi.plugin('upload').service('upload')
  const files = await app.strapi.db.query(FILE_UID).findMany()

  await Promise.all(
    files.map((file) => {
      return upload.remove(file)
    })
  )
}

export function getPluginConfig(app: TestApp) {
  return app.strapi.config.get<PluginConfig>(PLUGIN_UID)
}
