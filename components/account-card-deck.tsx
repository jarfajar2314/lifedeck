"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Pencil, Trash2 } from "lucide-react"
import { AccountBadge, AccountIcon } from "@/components/account-badge"
import { cn } from "@/lib/utils"
import type { Account } from "@/lib/db"

type AccountCardDeckProps = {
  accounts: Account[]
  variant: "compact" | "stack"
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
  onSelect,
  onEdit,
  onDelete,
}: AccountCardDeckProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    () => accounts[accounts.length - 1]?.id ?? null
  )

  if (accounts.length === 0) return null

  if (variant === "compact") {
    return (
      <div
        className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory"
        role="list"
        aria-label="Account cards"
      >
        {accounts.map((acc) => {
          const color = acc.color || "#6B7280"
          return (
            <motion.button
              key={acc.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect?.(acc)}
              role="listitem"
              className="relative flex w-44 shrink-0 snap-start flex-col justify-between gap-4 overflow-hidden rounded-2xl glass-surface p-3.5 text-left transition-colors"
              style={{
                backgroundImage: `linear-gradient(135deg, ${color}28 0%, ${color}0a 60%, transparent 100%)`,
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
                  {onEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onEdit(acc)
                      }}
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-background/60 text-muted-foreground ring-1 ring-border/50 transition-colors hover:bg-secondary hover:text-foreground"
                      aria-label={`Edit ${acc.name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDelete(acc)
                      }}
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-background/60 text-muted-foreground ring-1 ring-border/50 transition-colors hover:bg-destructive/15 hover:text-destructive"
                      aria-label={`Delete ${acc.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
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
