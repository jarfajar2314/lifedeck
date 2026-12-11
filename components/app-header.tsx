"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, BarChart2 } from "lucide-react"
import { LifeDeckLogo } from "@/components/lifedeck-logo"
import { SpaceSelector } from "@/components/space-selector"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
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
        "pointer-events-none bg-gradient-to-b from-background/85 via-background/45 to-transparent pt-[max(0.625rem,env(safe-area-inset-top))] pb-2",
        sticky && "sticky top-0 z-30"
      )}
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full glass-floating p-1">
          {showBack && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => router.back()}
              className="rounded-full"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <div className={cn("flex items-center", !showBack && "pl-2")}>
            <LifeDeckLogo />
          </div>
          <SpaceSelector
            spaces={spaces}
            currentId={currentId}
            onSwitch={onSwitch}
            onCreateSpace={onCreateSpace}
            onJoinSpace={onJoinSpace}
            onRegenerateCode={onRegenerateCode}
            seamless
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-full glass-floating p-1">
          {showReportsLink && (
            <Link
              href="/reports"
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
              aria-label="Reports & Analytics"
              title="Reports & Analytics"
            >
              <BarChart2 className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenUserMenu}
            className="rounded-full"
            aria-label="Open settings"
            title="Settings"
          >
            <Avatar size="sm">
              <AvatarFallback className="text-foreground font-bold text-xs">
                {userName?.charAt(0)?.toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
          </Button>
        </div>
      </div>
    </header>
  )
}
