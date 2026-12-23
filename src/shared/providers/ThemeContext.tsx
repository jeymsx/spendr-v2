import { createContext, useContext, useEffect, useState } from 'react'

import { liveAccent } from '@/shared/lib/accentTheme'
import { stampLook } from '@/shared/lib/lookStamp'
import { switchThemeInOneFrame } from '@/shared/lib/themeSwitch'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'

/** What useTheme() hands out. */
export interface ThemeValue {
  /** 'light' or 'dark' */
  theme: string
  setTheme: React.Dispatch<React.SetStateAction<string>>
  toggleTheme: () => void
  style: 'flat' | 'vivid'
  setStyle: (next: string) => void
  /** The accent as it is drawn. */
  accentColor: string
  /** The accent as it was chosen, which is what a picker marks and what is saved: Graphite is drawn differently in each theme. */
  accentChoice: string
  setAccentColor: (color: string) => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

/**
 * The text that goes on the accent: white, unless the accent is so light
 * that white on it falls under 2.5:1 - Honey, Amber, Sage, Lagoon - when it
 * is the app's ink instead. Not the higher of the two every time: Azure
 * reads 2.9:1 against white and 6:1 against ink, and Spendr's blue button
 * has always been white on blue. The threshold keeps that, and turns the
 * pale accents that were genuinely hard to read.
 */
export function onAccent([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  // On a grey the ink is a grey too: slate on Graphite's white looked blue.
  if (r === g && g === b) return r > 128 ? '#171717' : '#ffffff'
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return 1.05 / (L + 0.05) >= 2.5 ? '#ffffff' : '#0f172a'
}

function applyAccent(color: string) {
  const [r, g, b] = hexToRgb(color)
  document.documentElement.style.setProperty('--color-primary', color)
  document.documentElement.style.setProperty('--color-primary-rgb', `${r}, ${g}, ${b}`)
  document.documentElement.style.setProperty('--color-on-primary', onAccent([r, g, b]))
  const root = document.documentElement
  // A white knob on Graphite's dark-mode white would be no knob at all (index.css --accent-knob).
  root.classList.toggle('accent-pale-grey', r === g && g === b && r > 128)
  if (color === DEFAULT_ACCENT) {
    root.classList.remove('accent-custom')
    root.classList.add('accent-blue')
  } else {
    root.classList.remove('accent-blue')
    root.classList.add('accent-custom')
  }
}

export interface ThemeProviderProps {
  children?: React.ReactNode
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<string>(() => {
    try {
      return localStorage.getItem('spendr-theme') || 'dark'
    } catch {
      return 'light'
    }
  })

  /* 'vivid' is the app as it has always looked: the accent washing the
     background, tinted glass cards. 'flat' is the clean one - neutral flat
     surfaces and hairlines, iOS and shadcn rather than Spendr's own glow -
     and in dark mode it goes to true black: lights out. Orthogonal to the
     theme, so either works in light and dark. See `html.flat` in index.css. */
  const [style, setStyleState] = useState<'flat' | 'vivid'>(() => {
    try {
      return localStorage.getItem('spendr-style') === 'flat' ? 'flat' : 'vivid'
    } catch {
      return 'vivid'
    }
  })

  const [accentChoice, setAccentColorState] = useState(() => {
    try {
      return localStorage.getItem('accentColor') || DEFAULT_ACCENT
    } catch {
      return DEFAULT_ACCENT
    }
  })

  const accentColor = liveAccent(accentChoice, theme)

  useEffect(() => {
    const root = document.documentElement
    switchThemeInOneFrame(() => root.classList.toggle('dark', theme === 'dark'))
    try {
      localStorage.setItem('spendr-theme', theme)
    } catch {
      // storage unavailable
    }
  }, [theme])

  useEffect(() => {
    switchThemeInOneFrame(() => document.documentElement.classList.toggle('flat', style === 'flat'))
    try {
      localStorage.setItem('spendr-style', style)
    } catch {
      // storage unavailable
    }
  }, [style])

  /* The page's own ground, which index.html set inline before the app
     loaded - inline, it outranks the stylesheet, so it has to follow a
     change here or the edges of an overscroll show the old colour. The
     browser's bar (theme-color) and the splash's ground (--boot-bg) take the
     same colour, so a light theme no longer gets a near-black bar on top. */
  useEffect(() => {
    const flat = style === 'flat'
    const ground = theme === 'dark' ? (flat ? '#000000' : '#0b0f14') : flat ? '#f2f2f7' : '#f8fafc'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', ground)
    document.documentElement.style.background = ground
    document.documentElement.style.setProperty('--boot-bg', ground)
  }, [theme, style])

  useEffect(() => {
    switchThemeInOneFrame(() => applyAccent(accentColor))
  }, [accentColor])
  useEffect(() => {
    try {
      localStorage.setItem('accentColor', accentChoice)
    } catch {
      // storage unavailable
    }
  }, [accentChoice])

  // Stamped, so a sync can tell a choice made here from an older one (lib/lookStamp.ts).
  const setTheme: ThemeValue['setTheme'] = next => {
    stampLook('theme')
    setThemeState(next)
  }
  const toggleTheme = () => setTheme(t => (t === 'light' ? 'dark' : 'light'))
  const setAccentColor = (color: string) => {
    stampLook('accent')
    setAccentColorState(color)
  }
  const setStyle = (next: string) => setStyleState(next === 'flat' ? 'flat' : 'vivid')

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, style, setStyle, accentColor, accentChoice, setAccentColor }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = (): ThemeValue => {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}

/** Whether the app is dark - false outside a ThemeProvider, for leaf pictures rendered alone (tests, previews). */
export const useIsDark = () => useContext(ThemeContext)?.theme === 'dark'
