/**
 * Smaller copies of the app icon, for the places that draw it small.
 *
 * public/icons/icon-512.png is the manifest's icon. Drawn at 80 or 88 CSS
 * pixels - the sign-in screen, the in-app splash in index.html - it was a
 * 175 KB download for a picture a phone shows at a few hundred pixels square.
 * These are the same art, scaled down by area averaging (each new pixel is
 * the mean of the source pixels it covers, alpha-weighted), which is how a
 * browser draws the big one small, so they look the same.
 *
 *   node scripts/make-icons.mjs
 *
 * No dependencies: it reads and writes the PNG itself (8-bit RGBA,
 * non-interlaced, which is what icon-512.png is). Run again when the icon
 * changes.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'

const SOURCE = 'public/icons/icon-512.png'
// Each size is a CSS size at 2x and 3x: the sign-in screen's 80px, the splash's 88px.
const SIZES = [160, 176, 240, 264]

/** @param {Buffer} file */
function decode(file) {
  let pos = 8
  let width = 0
  let height = 0
  const idat = []
  while (pos < file.length) {
    const len = file.readUInt32BE(pos)
    const type = file.toString('latin1', pos + 4, pos + 8)
    const data = file.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      const [depth, colour, , , interlace] = data.subarray(8)
      if (depth !== 8 || colour !== 6 || interlace !== 0) throw new Error('Expected an 8-bit RGBA, non-interlaced PNG')
    } else if (type === 'IDAT') idat.push(data)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      let v = line[x]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = v & 255
    }
  }
  return { width, height, pixels: out }
}

/** Area-average resample, with colour weighted by alpha so transparent edges stay clean. */
function resize({ width, height, pixels }, size) {
  const out = Buffer.alloc(size * size * 4)
  const scale = width / size
  for (let oy = 0; oy < size; oy++) {
    const y0 = oy * scale
    const y1 = y0 + scale
    for (let ox = 0; ox < size; ox++) {
      const x0 = ox * scale
      const x1 = x0 + scale
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let area = 0
      for (let sy = Math.floor(y0); sy < Math.min(height, Math.ceil(y1)); sy++) {
        const wy = Math.min(y1, sy + 1) - Math.max(y0, sy)
        for (let sx = Math.floor(x0); sx < Math.min(width, Math.ceil(x1)); sx++) {
          const w = wy * (Math.min(x1, sx + 1) - Math.max(x0, sx))
          const i = (sy * width + sx) * 4
          const alpha = pixels[i + 3] * w
          r += pixels[i] * alpha
          g += pixels[i + 1] * alpha
          b += pixels[i + 2] * alpha
          a += alpha
          area += w
        }
      }
      const o = (oy * size + ox) * 4
      if (a > 0) {
        out[o] = Math.round(r / a)
        out[o + 1] = Math.round(g / a)
        out[o + 2] = Math.round(b / a)
      }
      out[o + 3] = Math.round(a / area)
    }
  }
  return out
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
/** @param {Buffer} buf */
function crc32(buf) {
  let c = -1
  for (const byte of buf) c = CRC[(c ^ byte) & 255] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

/** @param {string} type @param {Buffer} data */
function chunk(type, data) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/** Each row with whichever filter leaves the smallest sum, as encoders do. */
function encode(pixels, size) {
  const stride = size * 4
  const rows = []
  for (let y = 0; y < size; y++) {
    let best = null
    let bestSum = Infinity
    for (let f = 0; f <= 4; f++) {
      const line = Buffer.alloc(stride + 1)
      line[0] = f
      let sum = 0
      for (let x = 0; x < stride; x++) {
        const v = pixels[y * stride + x]
        const a = x >= 4 ? pixels[y * stride + x - 4] : 0
        const b = y > 0 ? pixels[(y - 1) * stride + x] : 0
        const c = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0
        let pred = 0
        if (f === 1) pred = a
        else if (f === 2) pred = b
        else if (f === 3) pred = (a + b) >> 1
        else if (f === 4) {
          const p = a + b - c
          const pa = Math.abs(p - a)
          const pb = Math.abs(p - b)
          const pc = Math.abs(p - c)
          pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
        }
        const d = (v - pred) & 255
        line[x + 1] = d
        sum += d < 128 ? d : 256 - d
      }
      if (sum < bestSum) {
        bestSum = sum
        best = line
      }
    }
    rows.push(best)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const source = decode(readFileSync(SOURCE))
for (const size of SIZES) {
  const file = encode(resize(source, size), size)
  const path = `public/icons/icon-${size}.png`
  writeFileSync(path, file)
  console.log(`${path}  ${(file.length / 1024).toFixed(1)} KB`)
}
