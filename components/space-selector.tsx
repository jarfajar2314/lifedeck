"use client"

import { useState } from "react"
import { type SpaceWithRole } from "@/hooks/use-spaces"
import { InviteDialog } from "@/components/invite-dialog"
import { CreateSpaceDialog } from "@/components/create-space-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Home, User, Plus, ChevronDown, Users } from "lucide-react"
import { cn } from "@/lib/utils"

type SpaceSelectorProps = {
  spaces: SpaceWithRole[]
  currentId: string
  onSwitch: (id: string) => void
  onCreateSpace: (name: string) => Promise<{ id: string; inviteCode: string }>
  onJoinSpace: (code: string) => Promise<import("@/lib/db").Space | null>
  onRegenerateCode: (id: string) => Promise<string | undefined>
  seamless?: boolean
}

export function SpaceSelector({
  spaces,
  currentId,
  onSwitch,
  onCreateSpace,
  onJoinSpace,
  onRegenerateCode,
  seamless = false,
}: SpaceSelectorProps) {
  const [inviteOpen, setInviteOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const current = spaces.find((s) => s.id === currentId)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex items-center gap-1.5 rounded-full text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            seamless
              ? "h-9 px-2.5 hover:bg-foreground/[0.06]"
              : "min-h-10 glass-surface px-3.5 py-1.5 hover:bg-secondary/70"
          )}
        >
          {current?.name === "Personal" ? (
            <User className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Home className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{current?.name || "Personal"}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </DropdownMenuTrigger>

        <DropdownMenuContent className="w-56 rounded-xl glass-floating p-1.5" sideOffset={6}>
          {spaces.map((space) => (
            <DropdownMenuItem
              key={space.id}
              onClick={() => onSwitch(space.id)}
              className={cn(
                "min-h-10 gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer",
                space.id === currentId
                  ? "bg-accent-color/15 text-accent-color font-medium focus:bg-accent-color/20 focus:text-accent-color"
                  : "text-popover-foreground"
              )}
            >
              {space.name === "Personal" ? (
                <User className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Home className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">{space.name}</span>
              {space.role === "owner" && (
                <span className="text-[10px] text-muted-foreground">owner</span>
              )}
            </DropdownMenuItem>
          ))}

          <DropdownMenuSeparator className="my-1" />

          <DropdownMenuItem
            onClick={() => setCreateOpen(true)}
            className="min-h-10 gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Space</span>
          </DropdownMenuItem>

          {current && (
            <DropdownMenuItem
              onClick={() => setInviteOpen(true)}
              className="min-h-10 gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground cursor-pointer"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Invite / Join</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        inviteCode={current?.inviteCode ?? ""}
        currentSpaceName={current?.name ?? ""}
        onRegenerate={() => onRegenerateCode(currentId)}
        onJoin={async (code) => {
          const result = await onJoinSpace(code)
          return !!result
        }}
      />

      <CreateSpaceDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={async (name) => { await onCreateSpace(name) }}
      />
    </>
  )
}
