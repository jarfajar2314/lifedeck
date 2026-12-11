"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react"
import { AccountBadge, AccountIcon } from "@/components/account-badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Account } from "@/lib/db"

type AccountCardDeckProps = {
  accounts: Account[]
  variant: "bento" | "stack"
  limit?: number
  onSelect?: (account: Account) => void
  onEdit?: (account: Account) => void
  onDelete?: (account: Account) => void
}

function formatBalance(balance: number): string {
  const abs = Math.abs(balance)
  const formatted = "Rp" + abs.toLocaleString("id-ID")
  return balance < 0 ? `-${formatted}` : formatted
}

export function AccountCardDeck({
  accounts,
  variant,
  limit,
  onSelect,
  onEdit,
  onDelete,
}: AccountCardDeckProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    () => accounts[accounts.length - 1]?.id ?? null
  )

  if (accounts.length === 0) return null

  if (variant === "bento") {
    const displayed = limit ? accounts.slice(0, limit) : accounts
    return (
      <div
        className="grid grid-cols-2 gap-2.5"
        role="list"
        aria-label="Account cards"
      >
        {displayed.map((acc) => {
          const color = acc.color || "#6B7280"
          return (
            <motion.button
              key={acc.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect?.(acc)}
              role="listitem"
              className="relative flex min-h-24 flex-col justify-between gap-3 overflow-hidden rounded-2xl glass-surface p-3.5 text-left transition-colors"
              style={{
                backgroundImage: `linear-gradient(135deg, ${color}26 0%, ${color}08 60%, transparent 100%)`,
                borderColor: `${color}38`,
              }}
            >
              <div
                className="pointer-events-none absolute -right-2 -bottom-2 opacity-[0.08]"
                style={{ color }}
                aria-hidden="true"
              >
                <AccountIcon icon={acc.icon} className="h-14 w-14" />
              </div>

              <div className="relative z-10 flex items-center gap-2">
                <AccountBadge account={acc} size="sm" />
                <span className="truncate text-xs font-semibold text-foreground">
                  {acc.name}
                </span>
              </div>

              <span className="relative z-10 text-base font-bold tabular-nums text-foreground">
                {formatBalance(acc.balance)}
              </span>
            </motion.button>
          )
        })}
      </div>
    )
  }

  const activeId =
    expandedId && accounts.some((a) => a.id === expandedId)
      ? expandedId
      : accounts[accounts.length - 1]?.id ?? null

  return (
    <div className="flex flex-col pt-1" role="list" aria-label="Account wallet deck">
      {accounts.map((acc, idx) => {
        const color = acc.color || "#6B7280"
        const isLast = idx === accounts.length - 1
        const isExpanded = activeId === acc.id || isLast
        const prevAcc = idx > 0 ? accounts[idx - 1] : null
        const prevExpanded = prevAcc ? activeId === prevAcc.id : false

        return (
          <motion.div
            key={acc.id}
            layout
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            onClick={() => setExpandedId(acc.id === expandedId ? null : acc.id)}
            role="listitem"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                setExpandedId(acc.id === expandedId ? null : acc.id)
              }
            }}
            className={cn(
              "relative cursor-pointer overflow-hidden rounded-2xl glass-floating p-4 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
              idx > 0 && (prevExpanded ? "mt-3" : "-mt-10")
            )}
            style={{
              backgroundImage: `linear-gradient(135deg, ${color}38 0%, ${color}12 55%, transparent 100%)`,
              borderColor: `${color}45`,
            }}
          >
            <div
              className="pointer-events-none absolute -right-3 -bottom-3 opacity-[0.08]"
              style={{ color }}
              aria-hidden="true"
            >
              <AccountIcon icon={acc.icon} className="h-24 w-24" />
            </div>

            <div className="relative z-10 flex items-center justify-between gap-2">
              <AccountBadge account={acc} size="md" />
              <span className="rounded-full bg-background/80 px-3 py-1 text-xs font-bold tabular-nums text-foreground ring-1 ring-border/60">
                {formatBalance(acc.balance)}
              </span>
            </div>

            {isExpanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="relative z-10 mt-4 flex items-end justify-between gap-2"
              >
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {formatBalance(acc.balance)}
                </p>
                <div className="flex items-center gap-1">
                  {onSelect && (
                    <Button
                      type="button"
                      variant="glass"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelect(acc)
                      }}
                    >
                      Details <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  {onEdit && (
                    <Button
                      type="button"
                      variant="glass"
                      size="icon-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onEdit(acc)
                      }}
                      aria-label={`Edit ${acc.name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDelete(acc)
                      }}
                      aria-label={`Delete ${acc.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
          </motion.div>
        )
      })}
    </div>
  )
}
