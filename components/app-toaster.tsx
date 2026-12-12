"use client"

import { Toaster } from "sonner"
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react"
import { useTheme } from "@/components/theme-provider"

/** Sonner toaster styled with Liquid Glass surface tokens and safe-area top positioning. */
export function AppToaster() {
  const { themeKey } = useTheme()
  const isDark = themeKey.startsWith("dark") || themeKey.startsWith("oled")

  return (
    <Toaster
      position="top-center"
      offset="max(12px, env(safe-area-inset-top))"
      mobileOffset="max(12px, env(safe-area-inset-top))"
      duration={2600}
      visibleToasts={2}
      theme={isDark ? "dark" : "light"}
      icons={{
        success: <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />,
        error: <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />,
        warning: <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />,
        info: <Info className="h-4 w-4 text-accent-color" aria-hidden="true" />,
        loading: <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "glass-floating flex w-full max-w-sm items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-foreground",
          title: "text-sm font-medium leading-snug text-foreground",
          description: "text-xs text-muted-foreground",
          actionButton:
            "ml-auto shrink-0 rounded-xl bg-accent-color px-3 py-1.5 text-xs font-semibold text-accent-color-foreground transition-transform active:scale-95",
          cancelButton:
            "shrink-0 rounded-xl bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground",
          icon: "shrink-0",
        },
      }}
    />
  )
}
