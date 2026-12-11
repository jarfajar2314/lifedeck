"use client"

import { createContext, useContext, useEffect, useState, useCallback } from "react"

type BaseMode = "dark" | "light" | "oled"
type AccentColor = "emerald" | "violet" | "cyan" | "pink"
type PredefinedTheme = "pink-power" | "royal-purple"

type ThemeContextValue = {
  themeKey: string
  isPredefined: boolean
  accent: AccentColor | null
  liteGlass: boolean
  tabBar: boolean
  setTabBar: (enabled: boolean) => void
  setTheme: (key: string) => void
  setLiteGlass: (enabled: boolean) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const ACCENT_MAP: Record<AccentColor, { color: string; foreground: string }> = {
  emerald: { color: "oklch(0.72 0.18 160)", foreground: "oklch(0.145 0 0)" },
  violet: { color: "oklch(0.58 0.22 290)", foreground: "oklch(0.99 0 0)" },
  cyan: { color: "oklch(0.72 0.18 195)", foreground: "oklch(0.145 0 0)" },
  pink: { color: "oklch(0.58 0.22 350)", foreground: "oklch(0.99 0 0)" },
}

const ALL_VARS = [
  "--background", "--foreground", "--card", "--card-foreground",
  "--popover", "--popover-foreground",
  "--primary", "--primary-foreground",
  "--secondary", "--secondary-foreground",
  "--muted", "--muted-foreground",
  "--accent", "--accent-foreground",
  "--success", "--success-foreground",
  "--destructive",
  "--border", "--input", "--ring",
  "--radius",
  "--sidebar", "--sidebar-foreground",
  "--sidebar-primary", "--sidebar-primary-foreground",
  "--sidebar-accent", "--sidebar-accent-foreground",
  "--sidebar-border", "--sidebar-ring",
  "--accent-color", "--accent-color-foreground",
  "--glass-bg", "--glass-bg-strong", "--glass-border", "--glass-specular", "--glass-shadow",
]

const BASE_THEME_VARS: Record<BaseMode, Record<string, string>> = {
  light: {
    "--background": "oklch(1 0 0)",
    "--foreground": "oklch(0.145 0 0)",
    "--card": "oklch(1 0 0)",
    "--card-foreground": "oklch(0.145 0 0)",
    "--popover": "oklch(1 0 0)",
    "--popover-foreground": "oklch(0.145 0 0)",
    "--primary": "oklch(0.205 0 0)",
    "--primary-foreground": "oklch(0.985 0 0)",
    "--secondary": "oklch(0.97 0 0)",
    "--secondary-foreground": "oklch(0.205 0 0)",
    "--muted": "oklch(0.97 0 0)",
    "--muted-foreground": "oklch(0.556 0 0)",
    "--accent": "oklch(0.97 0 0)",
    "--accent-foreground": "oklch(0.205 0 0)",
    "--success": "oklch(0.55 0.18 142)",
    "--success-foreground": "oklch(1 0 0)",
    "--destructive": "oklch(0.577 0.245 27.325)",
    "--border": "oklch(0.922 0 0)",
    "--input": "oklch(0.922 0 0)",
    "--ring": "oklch(0.708 0 0)",
    "--radius": "0.625rem",
    "--sidebar": "oklch(0.985 0 0)",
    "--sidebar-foreground": "oklch(0.145 0 0)",
    "--sidebar-primary": "oklch(0.205 0 0)",
    "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    "--sidebar-accent": "oklch(0.97 0 0)",
    "--sidebar-accent-foreground": "oklch(0.205 0 0)",
    "--sidebar-border": "oklch(0.922 0 0)",
    "--sidebar-ring": "oklch(0.708 0 0)",
    "--glass-bg": "oklch(1 0 0 / 0.72)",
    "--glass-bg-strong": "oklch(1 0 0 / 0.84)",
    "--glass-border": "oklch(0.145 0 0 / 0.08)",
    "--glass-specular": "oklch(1 0 0 / 0.75)",
    "--glass-shadow": "0 8px 30px -12px oklch(0.145 0 0 / 0.12)",
  },
  dark: {
    "--background": "oklch(0.145 0 0)",
    "--foreground": "oklch(0.985 0 0)",
    "--card": "oklch(0.205 0 0)",
    "--card-foreground": "oklch(0.985 0 0)",
    "--popover": "oklch(0.205 0 0)",
    "--popover-foreground": "oklch(0.985 0 0)",
    "--primary": "oklch(0.922 0 0)",
    "--primary-foreground": "oklch(0.205 0 0)",
    "--secondary": "oklch(0.269 0 0)",
    "--secondary-foreground": "oklch(0.985 0 0)",
    "--muted": "oklch(0.269 0 0)",
    "--muted-foreground": "oklch(0.708 0 0)",
    "--accent": "oklch(0.269 0 0)",
    "--accent-foreground": "oklch(0.985 0 0)",
    "--success": "oklch(0.55 0.18 142)",
    "--success-foreground": "oklch(1 0 0)",
    "--destructive": "oklch(0.704 0.191 22.216)",
    "--border": "oklch(1 0 0 / 10%)",
    "--input": "oklch(1 0 0 / 15%)",
    "--ring": "oklch(0.556 0 0)",
    "--radius": "0.625rem",
    "--sidebar": "oklch(0.205 0 0)",
    "--sidebar-foreground": "oklch(0.985 0 0)",
    "--sidebar-primary": "oklch(0.488 0.243 264.376)",
    "--sidebar-primary-foreground": "oklch(0.985 0 0)",
    "--sidebar-accent": "oklch(0.269 0 0)",
    "--sidebar-accent-foreground": "oklch(0.985 0 0)",
    "--sidebar-border": "oklch(1 0 0 / 10%)",
    "--sidebar-ring": "oklch(0.556 0 0)",
    "--glass-bg": "oklch(0.205 0 0 / 0.62)",
    "--glass-bg-strong": "oklch(0.18 0 0 / 0.78)",
    "--glass-border": "oklch(1 0 0 / 0.11)",
    "--glass-specular": "oklch(1 0 0 / 0.14)",
    "--glass-shadow": "0 12px 32px -12px oklch(0 0 0 / 0.55)",
  },
  oled: {
    "--background": "#000000",
    "--foreground": "oklch(0.985 0 0)",
    "--card": "#000000",
    "--card-foreground": "oklch(0.985 0 0)",
    "--popover": "#000000",
    "--popover-foreground": "oklch(0.985 0 0)",
    "--primary": "oklch(0.922 0 0)",
    "--primary-foreground": "#000000",
    "--secondary": "oklch(0.18 0 0)",
    "--secondary-foreground": "oklch(0.985 0 0)",
    "--muted": "oklch(0.18 0 0)",
    "--muted-foreground": "oklch(0.556 0 0)",
    "--accent": "oklch(0.18 0 0)",
    "--accent-foreground": "oklch(0.985 0 0)",
    "--success": "oklch(0.55 0.18 142)",
    "--success-foreground": "oklch(1 0 0)",
    "--destructive": "oklch(0.704 0.191 22.216)",
    "--border": "oklch(1 0 0 / 8%)",
    "--input": "oklch(1 0 0 / 12%)",
    "--ring": "oklch(0.556 0 0)",
    "--radius": "0.625rem",
    "--sidebar": "#000000",
    "--sidebar-foreground": "oklch(0.985 0 0)",
    "--sidebar-primary": "oklch(0.488 0.243 264.376)",
    "--sidebar-primary-foreground": "#000000",
    "--sidebar-accent": "#000000",
    "--sidebar-accent-foreground": "oklch(0.985 0 0)",
    "--sidebar-border": "oklch(1 0 0 / 8%)",
    "--sidebar-ring": "oklch(0.556 0 0)",
    "--glass-bg": "oklch(0.06 0 0 / 0.88)",
    "--glass-bg-strong": "oklch(0.04 0 0 / 0.94)",
    "--glass-border": "oklch(1 0 0 / 0.10)",
    "--glass-specular": "oklch(1 0 0 / 0.10)",
    "--glass-shadow": "none",
  },
}

const PREDEFINED_VARS: Record<PredefinedTheme, Record<string, string>> = {
  "pink-power": {
    "--background": "oklch(0.93 0.04 330)",
    "--foreground": "oklch(0.12 0.05 330)",
    "--card": "oklch(0.955 0.025 330)",
    "--card-foreground": "oklch(0.12 0.05 330)",
    "--popover": "oklch(0.955 0.025 330)",
    "--popover-foreground": "oklch(0.12 0.05 330)",
    "--primary": "oklch(0.58 0.24 330)",
    "--primary-foreground": "oklch(1 0 0)",
    "--secondary": "oklch(0.89 0.035 330)",
    "--secondary-foreground": "oklch(0.16 0.05 330)",
    "--muted": "oklch(0.90 0.035 330)",
    "--muted-foreground": "oklch(0.4 0.08 330)",
    "--accent": "oklch(0.90 0.04 330)",
    "--accent-foreground": "oklch(0.58 0.24 330)",
    "--success": "oklch(0.55 0.18 142)",
    "--success-foreground": "oklch(1 0 0)",
    "--destructive": "oklch(0.6 0.24 27)",
    "--border": "oklch(0.85 0.03 330 / 0.5)",
    "--input": "oklch(0.85 0.03 330 / 0.5)",
    "--ring": "oklch(0.58 0.24 330 / 0.3)",
    "--radius": "0.625rem",
    "--sidebar": "oklch(0.94 0.03 330)",
    "--sidebar-foreground": "oklch(0.12 0.05 330)",
    "--sidebar-primary": "oklch(0.58 0.24 330)",
    "--sidebar-primary-foreground": "oklch(1 0 0)",
    "--sidebar-accent": "oklch(0.90 0.04 330)",
    "--sidebar-accent-foreground": "oklch(0.58 0.24 330)",
    "--sidebar-border": "oklch(0.85 0.03 330 / 0.3)",
    "--sidebar-ring": "oklch(0.58 0.24 330 / 0.3)",
    "--accent-color": "oklch(0.58 0.24 330)",
    "--accent-color-foreground": "oklch(0.99 0 0)",
    "--glass-bg": "oklch(0.97 0.02 330 / 0.72)",
    "--glass-bg-strong": "oklch(0.97 0.02 330 / 0.85)",
    "--glass-border": "oklch(0.68 0.24 330 / 0.16)",
    "--glass-specular": "oklch(1 0 0 / 0.7)",
    "--glass-shadow": "0 8px 28px -12px oklch(0.45 0.16 330 / 0.16)",
  },
  "royal-purple": {
    "--background": "oklch(0.92 0.04 270)",
    "--foreground": "oklch(0.12 0.06 270)",
    "--card": "oklch(0.945 0.025 270)",
    "--card-foreground": "oklch(0.12 0.06 270)",
    "--popover": "oklch(0.945 0.025 270)",
    "--popover-foreground": "oklch(0.12 0.06 270)",
    "--primary": "oklch(0.55 0.22 270)",
    "--primary-foreground": "oklch(1 0 0)",
    "--secondary": "oklch(0.88 0.035 270)",
    "--secondary-foreground": "oklch(0.16 0.06 270)",
    "--muted": "oklch(0.89 0.035 270)",
    "--muted-foreground": "oklch(0.4 0.08 270)",
    "--accent": "oklch(0.89 0.04 80)",
    "--accent-foreground": "oklch(0.55 0.22 270)",
    "--success": "oklch(0.55 0.18 142)",
    "--success-foreground": "oklch(1 0 0)",
    "--destructive": "oklch(0.6 0.24 27)",
    "--border": "oklch(0.84 0.03 270 / 0.5)",
    "--input": "oklch(0.84 0.03 270 / 0.5)",
    "--ring": "oklch(0.55 0.22 270 / 0.3)",
    "--radius": "0.625rem",
    "--sidebar": "oklch(0.93 0.03 270)",
    "--sidebar-foreground": "oklch(0.12 0.06 270)",
    "--sidebar-primary": "oklch(0.55 0.22 270)",
    "--sidebar-primary-foreground": "oklch(1 0 0)",
    "--sidebar-accent": "oklch(0.89 0.04 80)",
    "--sidebar-accent-foreground": "oklch(0.55 0.22 270)",
    "--sidebar-border": "oklch(0.84 0.03 270 / 0.3)",
    "--sidebar-ring": "oklch(0.55 0.22 270 / 0.3)",
    "--accent-color": "oklch(0.55 0.22 270)",
    "--accent-color-foreground": "oklch(0.99 0 0)",
    "--glass-bg": "oklch(0.96 0.02 270 / 0.72)",
    "--glass-bg-strong": "oklch(0.96 0.02 270 / 0.85)",
    "--glass-border": "oklch(0.55 0.22 270 / 0.16)",
    "--glass-specular": "oklch(1 0 0 / 0.7)",
    "--glass-shadow": "0 8px 28px -12px oklch(0.4 0.16 270 / 0.16)",
  },
}

function parseThemeKey(key: string): { baseMode?: BaseMode; accent?: AccentColor; predefined?: PredefinedTheme } {
  if (key === "pink-power") return { predefined: "pink-power" }
  if (key === "royal-purple") return { predefined: "royal-purple" }
  const parts = key.split("+")
  const mode = parts[0] as BaseMode
  const accent = parts[1] as AccentColor | undefined
  if (["dark", "light", "oled"].includes(mode)) {
    return { baseMode: mode, accent: accent || "emerald" }
  }
  return { baseMode: "dark", accent: "emerald" }
}

function applyVars(vars: Record<string, string>) {
  const root = document.documentElement
  for (const name of ALL_VARS) {
    if (name in vars) {
      root.style.setProperty(name, vars[name])
    } else {
      root.style.removeProperty(name)
    }
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeKey, setThemeKeyState] = useState<string>("dark+emerald")
  const [liteGlass, setLiteGlassState] = useState<boolean>(false)
  const [tabBar, setTabBarState] = useState<boolean>(false)

  useEffect(() => {
    const saved = localStorage.getItem("lifedeck-theme-key")
    if (saved) {
      setThemeKeyState(saved)
    } else {
      // migrate from old separate mode/accent storage
      const oldMode = localStorage.getItem("lifedeck-theme-mode")
      const oldAccent = localStorage.getItem("lifedeck-theme-accent")
      if (oldMode) {
        const migrated = oldAccent ? `${oldMode}+${oldAccent}` : `${oldMode}+emerald`
        setThemeKeyState(migrated)
        localStorage.setItem("lifedeck-theme-key", migrated)
        localStorage.removeItem("lifedeck-theme-mode")
        localStorage.removeItem("lifedeck-theme-accent")
      }
    }
    if (localStorage.getItem("lifedeck-lite-glass") === "true") {
      setLiteGlassState(true)
    }
    if (localStorage.getItem("lifedeck-tab-bar") === "true") {
      setTabBarState(true)
    }
  }, [])

  useEffect(() => {
    if (tabBar) document.documentElement.dataset.tabbar = "open"
    else delete document.documentElement.dataset.tabbar
  }, [tabBar])

  useEffect(() => {
    document.documentElement.classList.toggle("lite-glass", liteGlass)
  }, [liteGlass])

  useEffect(() => {
    const root = document.documentElement
    const parsed = parseThemeKey(themeKey)

    root.classList.remove("dark", "oled")

    if (parsed.predefined) {
      applyVars(PREDEFINED_VARS[parsed.predefined])
    } else if (parsed.baseMode) {
      if (parsed.baseMode === "dark") {
        root.classList.add("dark")
      } else if (parsed.baseMode === "oled") {
        root.classList.add("dark", "oled")
      }
      const vars = { ...BASE_THEME_VARS[parsed.baseMode] }
      const accentSpec = ACCENT_MAP[parsed.accent || "emerald"] || ACCENT_MAP.emerald
      vars["--accent-color"] = accentSpec.color
      vars["--accent-color-foreground"] = accentSpec.foreground
      applyVars(vars)
    }
  }, [themeKey])

  const setTheme = useCallback((key: string) => {
    setThemeKeyState(key)
    localStorage.setItem("lifedeck-theme-key", key)
  }, [])

  const setLiteGlass = useCallback((enabled: boolean) => {
    setLiteGlassState(enabled)
    localStorage.setItem("lifedeck-lite-glass", String(enabled))
  }, [])

  const setTabBar = useCallback((enabled: boolean) => {
    setTabBarState(enabled)
    localStorage.setItem("lifedeck-tab-bar", String(enabled))
  }, [])

  const parsed = parseThemeKey(themeKey)
  const isPredefined = !!parsed.predefined
  const accent = parsed.accent ?? null

  return (
    <ThemeContext.Provider value={{ themeKey, isPredefined, accent, liteGlass, tabBar, setTabBar, setTheme, setLiteGlass }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider")
  return ctx
}
