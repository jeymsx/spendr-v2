import { resample } from './wav'

/**
 * The microphone, for as long as one thing is being said.
 *
 * It is opened when the app starts listening and let go the moment it stops:
 * `finish` and `cancel` both stop its tracks before anything else, which is
 * what turns off the phone's own recording light.
 */

/** What phones record in: WebM on Android and Chrome, MP4 on an iPhone, Ogg on older Firefox. */
const KINDS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

/** The longest recording there can be; the server reads 60 seconds and no more. */
export const LONGEST_MS = 59_500

export interface Mic {
  /** How loud it is right now, 0 to 1. */
  level: () => number
  /** Stop, and get what was recorded: one channel, 16,000 samples a second. */
  finish: () => Promise<Float32Array>
  /** Stop, and throw it away. */
  cancel: () => void
}

type WithWebkit = typeof globalThis & { webkitAudioContext?: typeof AudioContext }
const AudioCtx = () => globalThis.AudioContext ?? (globalThis as WithWebkit).webkitAudioContext

/** Whether this browser can record at all. A page opened without https cannot. */
export const canRecord = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== 'undefined' &&
  !!AudioCtx()

/** `prompt`: the phone is going to ask. Not every browser says. */
export async function micAllowed(): Promise<PermissionState | 'unknown'> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state
  } catch {
    return 'unknown'
  }
}

/** @param onLost  the phone took it away: a call, or a headset pulled out */
export async function openMic(onLost: () => void): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
  const tracks = stream.getTracks()
  let ctx: AudioContext | null = null
  try {
    ctx = new (AudioCtx()!)()
    // iPhone starts it asleep. Only the light needs it awake, so it is not waited for.
    void ctx.resume().catch(() => {})
    const meter = ctx.createAnalyser()
    meter.fftSize = 1024
    const from = ctx.createMediaStreamSource(stream)
    from.connect(meter)
    const wave = new Uint8Array(meter.fftSize)

    const kind = KINDS.find(k => MediaRecorder.isTypeSupported(k))
    const recorder = new MediaRecorder(stream, kind ? { mimeType: kind } : undefined)
    const parts: Blob[] = []
    recorder.ondataavailable = e => {
      if (e.data.size) parts.push(e.data)
    }
    recorder.start()

    // Heard only when the phone ends it: stopping a track here says nothing.
    for (const t of tracks) t.addEventListener('ended', onLost)
    const off = () => {
      if (recorder.state !== 'inactive') recorder.stop()
      for (const t of tracks) {
        t.removeEventListener('ended', onLost)
        t.stop()
      }
      from.disconnect()
    }
    const close = () => void ctx?.close().catch(() => {})

    return {
      level() {
        meter.getByteTimeDomainData(wave)
        let sum = 0
        for (const v of wave) sum += ((v - 128) / 128) ** 2
        // Speech sits low in the range, so the quiet end is opened up.
        return Math.min(1, (Math.sqrt(sum / wave.length) * 5) ** 0.7)
      },
      async finish() {
        const done = new Promise<void>(r => {
          if (recorder.state === 'inactive') r()
          else recorder.onstop = () => r()
        })
        off()
        await done
        try {
          const audio = await ctx!.decodeAudioData(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer())
          const one = new Float32Array(audio.length)
          for (let c = 0; c < audio.numberOfChannels; c++) {
            const channel = audio.getChannelData(c)
            for (let i = 0; i < one.length; i++) one[i] += channel[i] / audio.numberOfChannels
          }
          return resample(one, audio.sampleRate).subarray(0, (LONGEST_MS / 1000) * 16_000)
        } finally {
          close()
        }
      },
      cancel() {
        recorder.ondataavailable = null
        off()
        close()
      },
    }
  } catch (e) {
    for (const t of tracks) t.stop()
    void ctx?.close().catch(() => {})
    throw e
  }
}

/** Why the microphone would not open, and what to do about it. */
export function micTrouble(e: unknown, agent = navigator.userAgent, touch = navigator.maxTouchPoints > 0): string {
  switch ((e as { name?: string } | null)?.name) {
    case 'NotAllowedError':
    case 'SecurityError': {
      const off = 'Spendr isn’t allowed to use the microphone.'
      // An iPad says it is a Mac, and no Mac has a touch screen.
      if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touch))
        return `${off} Close Spendr, open it again and tap Allow when it asks.`
      if (/Android/.test(agent)) return `${off} Allow it in your browser’s settings, under Site settings.`
      return `${off} Allow it from the icon beside the web address.`
    }
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'There’s no microphone here. You can type it instead.'
    case 'NotReadableError':
    case 'AbortError':
      return 'Something else is using the microphone. Try again after.'
    default:
      return 'The microphone didn’t start. Try again, or type it.'
  }
}
