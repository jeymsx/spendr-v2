/**
 * A recording as the one kind of file that is sent: a WAV, 16,000 samples a
 * second, one channel, 16 bits.
 *
 * Phones each record in a format of their own - WebM on Android, MP4 on an
 * iPhone - so the phone decodes its own recording (lib/voice/mic.ts) and this
 * writes it out plainly. It is the size speech reading works at, so nothing
 * is lost, and its length can be checked before it is read
 * (supabase/functions/spendr-ai).
 */

export const RATE = 16_000

/** Fewer samples a second, each the average of the ones it stands for. */
export function resample(samples: Float32Array, from: number, to = RATE): Float32Array {
  if (from === to || !samples.length) return samples
  const step = from / to
  const out = new Float32Array(Math.floor(samples.length / step))
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * step)
    const b = Math.min(samples.length, Math.max(a + 1, Math.floor((i + 1) * step)))
    let sum = 0
    for (let j = a; j < b; j++) sum += samples[j]
    out[i] = sum / (b - a)
  }
  return out
}

/** The WAV file, header and all, of samples at RATE. */
export function toWav(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const word = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i)
  }
  word(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  word(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  word(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, Math.round(v * 32_767), true)
  }
  return bytes
}

/** Base64, in pieces: a whole recording is too many arguments for one call. */
export function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8_190) s += String.fromCharCode(...bytes.subarray(i, i + 8_190))
  return btoa(s)
}

/** A twentieth of a second at a time: a word is loud for longer than a knock. */
const WINDOW = RATE / 20
/** Quieter than somebody talking low at arm's length, louder than a quiet room. */
const HUSH = 0.01
/** Loud for this many of those, in all, is somebody saying something. */
const SAYS = 3

/**
 * Whether nobody said anything. Told on the phone, so that a silent recording
 * is never sent: it would cost a turn, and the model makes words up for it.
 */
export function isSilent(samples: Float32Array): boolean {
  let loud = 0
  for (let at = 0; at + WINDOW <= samples.length; at += WINDOW) {
    let sum = 0
    for (let i = at; i < at + WINDOW; i++) sum += samples[i] * samples[i]
    if (Math.sqrt(sum / WINDOW) > HUSH && ++loud >= SAYS) return false
  }
  return true
}
