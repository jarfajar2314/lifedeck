"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, BarChart2 } from "lucide-react"
import { LifeDeckLogo } from "@/components/lifedeck-logo"
import { SpaceSelector } from "@/components/space-selector"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import type { SpaceWithRole } from "@/hooks/use-spaces"
import type { Space } from "@/lib/db"

type AppHeaderProps = {
  spaces: SpaceWithRole[]
  currentId: string
  onSwitch: (id: string) => void
  onCreateSpace: (name: string) => Promise<{ id: string; inviteCode: string }>
  onJoinSpace: (code: string) => Promise<Space | null>
  onRegenerateCode: (id: string) => Promise<string | undefined>
  userName?: string | null
  onOpenUserMenu: () => void
  showBack?: boolean
  showReportsLink?: boolean
  sticky?: boolean
}

export function AppHeader({
  spaces,
  currentId,
  onSwitch,
  onCreateSpace,
  onJoinSpace,
  onRegenerateCode,
  userName,
  onOpenUserMenu,
  showBack = false,
  showReportsLink = false,
  sticky = true,
}: AppHeaderProps) {
  const router = useRouter()

  return (
    <header
      className={cn(
        "glass-floating border-x-0 border-t-0 border-b border-border/60",
        sticky && "sticky top-0 z-30"
      )}
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          {showBack && (
            <button
              onClick={() => router.back()}
              className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-secondary/60"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <LifeDeckLogo />
          <SpaceSelector
            spaces={spaces}
            currentId={currentId}
            onSwitch={onSwitch}
            onCreateSpace={onCreateSpace}
            onJoinSpace={onJoinSpace}
            onRegenerateCode={onRegenerateCode}
          />
        </div>

        <div className="flex items-center gap-1">
          {showReportsLink && (
            <Link
              href="/reports"
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
              aria-label="Reports & Analytics"
              title="Reports & Analytics"
            >
              <BarChart2 className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
          <button
            onClick={onOpenUserMenu}
            className="flex h-12 w-12 items-center justify-center rounded-full transition-colors hover:bg-secondary/60"
            aria-label="Open settings"
            title="Settings"
          >
            <Avatar size="sm">
              <AvatarFallback className="text-foreground font-bold text-sm">
                {userName?.charAt(0)?.toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
          </button>
        </div>
      </div>
    </header>
  )
}
