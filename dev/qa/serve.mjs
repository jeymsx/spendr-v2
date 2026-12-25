// A build served the way Vercel serves it: vercel.json's headers and
// rewrites, and squeezed on the way out, so a slow connection takes as long
// as it would for a person.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { ROOT } from './harness.mjs'

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
}

/**
 * Serves `dist` on a free port. Gives back its address, how to stop it, and
 * how to serve another build in its place, as a deploy does.
 */
export async function serveBuild(dist) {
  let from = dist
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build in ${dist}: npx vite build --outDir <folder>`)
  const cfg = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'))
  const rewrite = new RegExp('^' + cfg.rewrites[0].source + '$')
  const kept = new Map()
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = join(from, path)
    if (!(existsSync(file) && statSync(file).isFile())) {
      if (!rewrite.test(path)) return res.writeHead(404).end()
      file = join(from, 'index.html')
    }
    for (const h of cfg.headers[0].headers) res.setHeader(h.key, h.value)
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    res.setHeader('Content-Type', type)
    if (!kept.has(file)) {
      const body = readFileSync(file)
      kept.set(file, /text|json|svg/.test(type) ? { body: gzipSync(body), zip: true } : { body, zip: false })
    }
    const { body, zip } = kept.get(file)
    if (zip) res.setHeader('Content-Encoding', 'gzip')
    res.end(body)
  })
  await new Promise(r => server.listen(0, '127.0.0.1', () => r(null)))
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address())
  return {
    url: `http://localhost:${port}`,
    stop: () => server.close(),
    deploy: (/** @type {string} */ next) => {
      from = next
    },
  }
}
