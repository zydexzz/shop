import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import { PRODUCT_WIDTHS } from '../src/lib/images.ts'
import { STUDIO_REPLACE_ENDPOINT, type ReplaceRequest } from '../src/lib/studio-api.ts'

const MAX_BODY_BYTES = 8_000_000

class RequestError extends Error {}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new RequestError('Фото слишком большое.')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function decodeWebp(value: unknown): Buffer {
  const bytes = Buffer.from(typeof value === 'string' ? value : '', 'base64')
  if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP') {
    throw new RequestError('Браузер не смог сохранить WebP. Откройте страницу в Chrome.')
  }
  return bytes
}

/** Saves the photo under a new name (old files are cached for 30 days) and points the product to it. */
async function replacePhoto(root: string, { productId, files }: ReplaceRequest): Promise<string> {
  const catalog = path.join(root, 'src/data/products.ts')
  const source = await readFile(catalog, 'utf8')
  if (typeof productId !== 'string' || !/^[\w-]+$/.test(productId)) throw new RequestError('Неизвестный товар.')

  const start = source.indexOf(`id: '${productId}'`)
  const match = start === -1 ? null : /image: '([\w-]+)'/.exec(source.slice(start))
  if (!match) throw new RequestError('Товар не найден в src/data/products.ts.')

  const photos = PRODUCT_WIDTHS.map((width) => ({ width, bytes: decodeWebp(files?.[width]) }))
  const baseName = match[1].replace(/-v\d+$/, '')
  const file = (name: string, width: number) => path.join(root, 'public/images', `${name}-${width}.webp`)
  let version = 2
  while (existsSync(file(`${baseName}-v${version}`, PRODUCT_WIDTHS[0]))) version++
  const image = `${baseName}-v${version}`

  await Promise.all(photos.map(({ width, bytes }) => writeFile(file(image, width), bytes)))
  const at = start + match.index
  await writeFile(catalog, `${source.slice(0, at)}image: '${image}'${source.slice(at + match[0].length)}`)
  return image
}

/**
 * "Заменить на сайте" for the photo studio. Runs only in `npm run dev`, so a visitor of the live
 * site has nothing to call: the owner replaces the photo locally and publishes it with a git push.
 */
export function studioReplace(): Plugin {
  return {
    name: 'shop:studio-replace',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(STUDIO_REPLACE_ENDPOINT, async (request, response) => {
        const reply = (status: number, body: unknown) => {
          response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
          response.end(JSON.stringify(body))
        }
        // Other websites open in the same browser must not be able to write project files.
        const origin = request.headers.origin
        if (request.method !== 'POST' || !origin || new URL(origin).host !== request.headers.host) {
          return reply(403, { error: 'Доступно только со страницы «Фотостудия».' })
        }
        try {
          reply(200, { image: await replacePhoto(server.config.root, JSON.parse(await readBody(request))) })
        } catch (error) {
          if (!(error instanceof RequestError)) server.config.logger.error(`studio: ${String(error)}`)
          reply(400, { error: error instanceof RequestError ? error.message : 'Не получилось сохранить фото.' })
        }
      })
    },
  }
}
