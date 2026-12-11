"use client"

import { PhosphorIcon } from "@/components/phosphor-icon"
import type { Account } from "@/lib/db"

type AccountBadgeProps = {
  account: Account
  size?: "sm" | "md"
}

export function AccountIcon({ icon, className }: { icon?: string; className?: string }) {
  return <PhosphorIcon name={icon || "wallet"} className={className} />
}

export function AccountBadge({ account, size = "sm" }: AccountBadgeProps) {
  const color = account.color || "#6B7280"
  const iconEl = <AccountIcon icon={account.icon} className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} />

  if (size === "sm") {
    return (
      <span className="inline-flex items-center justify-center rounded-full text-foreground" style={{ width: 20, height: 20, backgroundColor: color }} aria-hidden="true">
        {iconEl}
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-foreground" style={{ backgroundColor: `${color}20` }}>
      {iconEl}
      {account.name}
    </span>
  )
}
