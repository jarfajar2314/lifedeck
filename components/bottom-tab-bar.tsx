"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeftRight, BarChart3, Home, Settings } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { cn } from "@/lib/utils"

const TABS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, match: (p: string) => p.startsWith("/transactions") },
  { href: "/reports", label: "Reports", icon: BarChart3, match: (p: string) => p.startsWith("/reports") },
  { href: "/settings/space", label: "Settings", icon: Settings, match: (p: string) => p.startsWith("/settings") },
]

export function BottomTabBar() {
  const pathname = usePathname()
  const { user } = useAuth()

  if (!user || pathname.startsWith("/sign-") || pathname.startsWith("/offline")) return null

  return (
    <>
      <div aria-hidden="true" className="h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0" />
      <nav
        aria-label="Primary"
        className="glass-floating fixed inset-x-0 bottom-0 z-40 rounded-none border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]"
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
