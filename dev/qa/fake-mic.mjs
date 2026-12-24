// A pretend microphone for Chrome: a WAV it plays in place of one, on a loop.
// What it "says" is only loud or quiet - the words come from the stand-in
// (POST /__ai {"heard": ...}) - but it is really recorded, decoded and sent.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { OUT } from './harness.mjs'

const RATE = 48_000

/** Bursts of a low note, about as long and as far apart as words; or nothing at all. */
function wav(/** @type {boolean} */ talking) {
  const n = RATE * 4
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + n * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(RATE, 24)
  b.writeUInt32LE(RATE * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * 2, 40)
  if (talking) {
    for (let i = 0; i < n; i++) {
      const t = i / RATE
      const word = Math.max(0, Math.sin(t * 2 * Math.PI * 2.5))
      const note = Math.sin(t * 2 * Math.PI * 170) + 0.5 * Math.sin(t * 2 * Math.PI * 510)
      b.writeInt16LE(Math.round(word * note * 9_000), 44 + i * 2)
    }
  }
  return b
}

/** Chrome's flags for one. Always given, so that no check ever opens this computer's own. */
export function fakeMic(/** @type {'talking' | 'silent'} */ kind) {
  const file = join(OUT, `mic-${kind}.wav`)
  writeFileSync(file, wav(kind === 'talking'))
  return ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}`]
}

/** What the browser says when it is asked for the microphone, in place of its own question. */
export const micPermission = (
  /** @type {any} */ s,
  /** @type {string} */ origin,
  /** @type {'granted' | 'denied' | 'prompt'} */ setting,
) => s.browserSend('Browser.setPermission', { permission: { name: 'microphone' }, setting, origin })
