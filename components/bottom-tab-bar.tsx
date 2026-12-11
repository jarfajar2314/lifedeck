"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeftRight, BarChart3, ChevronUp, Home, Settings } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { cn } from "@/lib/utils"

const STORAGE_KEY = "lifedeck:tabbar"

const TABS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, match: (p: string) => p.startsWith("/transactions") },
  { href: "/reports", label: "Reports", icon: BarChart3, match: (p: string) => p.startsWith("/reports") },
  { href: "/settings/space", label: "Settings", icon: Settings, match: (p: string) => p.startsWith("/settings") },
]

export function BottomTabBar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(localStorage.getItem(STORAGE_KEY) === "open")
  }, [])

  // Exposes state to CSS so other fixed elements (command bar) can offset themselves.
  useEffect(() => {
    if (open) document.documentElement.dataset.tabbar = "open"
    else delete document.documentElement.dataset.tabbar
    return () => {
      delete document.documentElement.dataset.tabbar
    }
  }, [open])

  const toggle = () => {
    const next = !open
    setOpen(next)
    localStorage.setItem(STORAGE_KEY, next ? "open" : "closed")
  }

  if (!user || pathname.startsWith("/sign-") || pathname.startsWith("/offline")) return null

  return (
    <>
      {open && <div aria-hidden="true" className="h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0" />}

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? "Hide navigation bar" : "Show navigation bar"}
        aria-expanded={open}
        className={cn(
          "fixed left-1/2 z-40 flex h-6 w-16 -translate-x-1/2 items-start justify-center transition-[bottom,opacity] duration-300",
          open
            ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom))] opacity-60"
            : "bottom-[env(safe-area-inset-bottom)] opacity-80"
        )}
      >
        <span className="glass-floating flex h-5 w-12 items-center justify-center rounded-t-lg rounded-b-none border-b-0 text-muted-foreground">
          <ChevronUp className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </span>
      </button>

      <nav
        aria-label="Primary"
        inert={!open}
        className={cn(
          "glass-floating fixed inset-x-0 bottom-0 z-40 rounded-none border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] transition-transform duration-300",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        <ul className="mx-auto flex h-14 max-w-2xl items-stretch">
          {TABS.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname)
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors active:opacity-60",
                    active ? "text-accent-color" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" strokeWidth={active ? 2.25 : 1.75} />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
