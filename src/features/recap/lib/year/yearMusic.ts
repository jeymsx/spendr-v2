/**
 * The yearly Wrapped's music: one track a chapter, by the chapter's colour,
 * crossfaded as the story moves between chapters (yearTheme.ts YEAR_SLIDES).
 *
 *   blue   the opening, the plan, the close and the cards  Light on Still Water
 *   coral  the money                                       Monday Morning Ledger
 *   lime   the habits                                      Second Nature
 *   lilac  who you were                                    Roadside Clarity
 *
 * The four were made for Spendr in Lyria; public/audio/wrapped holds them
 * trimmed of silence at both ends, levelled to -16 LUFS and looping.
 *
 * Every track plays through its own gain into one master. A change of
 * chapter only moves gains: the new track comes up faster than the old one
 * goes down, so the two overlap and there is never a quiet gap, and a burst
 * of Next and Back taps only turns the same gains round again. A track that
 * has faded out is paused where it was, and picks up from there when its
 * chapter comes back. Holding the story, or leaving the tab, fades the master
 * out and pauses; letting go fades it back.
 *
 * Browsers only start sound from a tap. The tap that opens the story calls
 * primeYearMusic(), so the music is there from the first slide; a story
 * opened some other way (a notification) starts it on its first tap.
 */

type Chapter = 'blue' | 'coral' | 'lime' | 'lilac'

const SRC: Record<Chapter, string> = {
  blue: '/audio/wrapped/blue.mp3',
  coral: '/audio/wrapped/coral.mp3',
  lime: '/audio/wrapped/lime.mp3',
  lilac: '/audio/wrapped/lilac.mp3',
}
/** The order the chapters come in, so the next one can load ahead. */
const ORDER: Chapter[] = ['blue', 'coral', 'lime', 'lilac']

/** Seconds: the old track's fade out, and the new one's (shorter) fade in. */
const OUT_S = 2.2
const IN_S = 1.2
/** Seconds: the whole story's sound going and coming back. */
const HUSH_S = 0.35
const WAKE_S = 0.8
/** A finger down longer than this is a hold, not a tap. */
const HOLD_MS = 300
/** How loud the music sits under the story. */
const LEVEL = 0.8
/** Where the sound switch is remembered: 'off' once someone turns it off. */
export const SOUND_KEY = 'spendr-year-wrapped-sound'

export const isChapter = (name: string): name is Chapter => Object.prototype.hasOwnProperty.call(SRC, name)

export interface YearMusic {
  /** a slide's colour; one that is not a chapter keeps the current track */
  setChapter: (chapter: string) => void
  /** the story held, or the tab hidden */
  setStill: (still: boolean) => void
  /** the sound switch */
  setOn: (on: boolean) => void
  /** call from a tap: starts the sound */
  unlock: () => void
  /** fades out and lets the story's hold on the sound go */
  dispose: () => void
  /** what is playing and how loud, for the browser checks */
  peek: () => object
}

/** Safari before 14.1 named the constructor with its prefix. */
type PrefixedWindow = Window & { webkitAudioContext?: typeof AudioContext }
/** iOS 17's audio session, which other browsers do not have. */
type SessionNavigator = Navigator & { audioSession?: { type: string } }

type Track = {
  el: HTMLAudioElement
  gain: GainNode
  timer: number
}

/*
 * One audio graph for the page's life, shared by every opening of the story.
 * An iPhone only lets sound start from a tap, and remembers that for the
 * context and for each <audio> element that played in one: so the graph is
 * made once, woken in a tap, and every later story reuses it.
 */
const shared: {
  ctx: AudioContext | null
  master: GainNode | null
  tracks: Partial<Record<Chapter, Track>>
  woken: boolean
  owner: object | null
  want: Chapter | null
} = { ctx: null, master: null, tracks: {}, woken: false, owner: null, want: null }

function ensure() {
  if (shared.ctx) return true
  const AC =
    typeof window === 'undefined'
      ? null
      : (window.AudioContext ?? (window as PrefixedWindow).webkitAudioContext ?? null)
  if (!AC) return false
  shared.ctx = new AC()
  shared.master = shared.ctx.createGain()
  shared.master.gain.value = 0
  shared.master.connect(shared.ctx.destination)
  return true
}

function track(name: Chapter): Track | undefined {
  const have = shared.tracks[name]
  if (have || !shared.ctx || !shared.master) return have
  const el = new Audio()
  el.src = SRC[name]
  el.loop = true
  el.preload = 'auto'
  el.setAttribute('playsinline', '')
  const gain = shared.ctx.createGain()
  gain.gain.value = 0
  shared.ctx.createMediaElementSource(el).connect(gain).connect(shared.master)
  const t = { el, gain, timer: 0 }
  shared.tracks[name] = t
  return t
}

/**
 * Starts the sound from inside a tap: the context running, iOS told this is
 * music (so the silent switch does not mute it, as it does Web Audio by
 * default), and each track played for a moment at no volume, which is what
 * lets an iPhone play it later without a tap of its own.
 */
function wake() {
  if (!ensure() || !shared.ctx) return false
  const session = (navigator as SessionNavigator).audioSession
  if (session && session.type !== 'playback') {
    try {
      session.type = 'playback'
    } catch {
      /* older Safari */
    }
  }
  if (shared.ctx.state === 'suspended') shared.ctx.resume().catch(() => {})
  if (!shared.woken) {
    shared.woken = true
    for (const name of ORDER) {
      const t = track(name)
      if (!t) continue
      t.el
        .play()
        .then(() => {
          if (shared.want !== name) t.el.pause()
        })
        .catch(() => {
          shared.woken = false
        })
    }
  }
  return true
}

/** Call from the tap that opens the yearly Wrapped, before it navigates. */
export function primeYearMusic() {
  try {
    if (localStorage.getItem(SOUND_KEY) === 'off') return
  } catch {
    /* private mode: play */
  }
  wake()
}

export function createYearMusic(): YearMusic {
  const me: object = {}
  const tracks = shared.tracks
  let want: Chapter | null = null
  let on = true
  let still = false
  let unlocked = false
  let gone = false
  let hushTimer = 0
  let holdTimer = 0

  /** From wherever it is now, in a straight line. */
  function ramp(p: AudioParam, to: number, s: number) {
    const ctx = shared.ctx
    if (!ctx) return
    const now = ctx.currentTime
    p.cancelScheduledValues(now)
    p.setValueAtTime(p.value, now)
    p.linearRampToValueAtTime(to, now + s)
  }

  const play = (el: HTMLAudioElement) => {
    if (el.paused)
      el.play().catch(() => {
        /* not unlocked yet: the next tap tries again */
      })
  }

  function apply() {
    const master = shared.master
    if (!shared.ctx || !master || gone || shared.owner !== me) return
    const audible = on && !still && unlocked
    shared.want = audible ? want : null
    if (want) {
      track(want)
      // The next chapter's track loads while this one plays.
      const after = ORDER[ORDER.indexOf(want) + 1]
      if (after && audible) track(after)
    }
    clearTimeout(hushTimer)
    ramp(master.gain, audible ? LEVEL : 0, audible ? WAKE_S : HUSH_S)
    for (const [name, t] of Object.entries(tracks)) {
      if (!t) continue
      clearTimeout(t.timer)
      if (name === want) {
        if (audible) play(t.el)
        ramp(t.gain.gain, 1, IN_S)
      } else {
        ramp(t.gain.gain, 0, OUT_S)
        // Paused once it is silent, so it keeps its place for next time.
        t.timer = window.setTimeout(() => t.el.pause(), OUT_S * 1000 + 100)
      }
    }
    // Hushed for a hold or a hidden tab: pause once the fade is done.
    if (!audible) {
      hushTimer = window.setTimeout(
        () => {
          if (shared.owner === me) Object.values(tracks).forEach(t => t?.el.pause())
        },
        HUSH_S * 1000 + 100,
      )
    }
  }

  // This story holds the shared sound until it lets go. In development a
  // second mount takes it over from the first, which StrictMode unmounts.
  shared.owner = me

  return {
    setChapter(chapter) {
      if (!isChapter(chapter) || chapter === want) return
      want = chapter as Chapter
      apply()
    },
    setStill(s) {
      clearTimeout(holdTimer)
      if (s === still) return
      // Every tap puts a finger down for a moment: only a real hold hushes.
      if (s)
        holdTimer = window.setTimeout(() => {
          still = true
          apply()
        }, HOLD_MS)
      else {
        still = false
        apply()
      }
    },
    setOn(o) {
      if (o === on) return
      on = o
      if (on) this.unlock()
      else apply()
    },
    unlock() {
      if (gone || !on) return
      shared.owner = me
      if (!wake()) return
      unlocked = true
      apply()
    },
    peek() {
      return {
        want,
        on,
        still,
        unlocked,
        state: shared.ctx?.state ?? 'none',
        master: Math.round((shared.master?.gain.value ?? 0) * 100) / 100,
        tracks: Object.fromEntries(
          Object.entries(tracks).map(([n, t]) => [
            n,
            {
              paused: t?.el.paused,
              at: Math.round((t?.el.currentTime ?? 0) * 10) / 10,
              gain: Math.round((t?.gain.gain.value ?? 0) * 100) / 100,
            },
          ]),
        ),
      }
    },
    dispose() {
      if (gone) return
      gone = true
      clearTimeout(hushTimer)
      clearTimeout(holdTimer)
      if (shared.owner !== me || !shared.master) return
      shared.owner = null
      shared.want = null
      ramp(shared.master.gain, 0, 0.5)
      // Silent, then each track back to its start for the next time the story opens.
      window.setTimeout(() => {
        if (shared.owner) return
        Object.values(tracks).forEach(t => {
          if (!t) return
          clearTimeout(t.timer)
          t.el.pause()
          t.el.currentTime = 0
          t.gain.gain.cancelScheduledValues(0)
          t.gain.gain.value = 0
        })
      }, 600)
    },
  }
}
