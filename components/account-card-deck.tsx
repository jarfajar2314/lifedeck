"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { ArrowUpRight, Pencil, Trash2 } from "lucide-react"
import { AccountBadge, AccountIcon } from "@/components/account-badge"
import { Button } from "@/components/ui/button"
import { useCurrency } from "@/hooks/use-currency"
import { resolveAccountCard } from "@/lib/account-cards"
import { formatCurrency } from "@/lib/currency"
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

export function AccountCardDeck({
  accounts,
  variant,
  limit,
  onSelect,
  onEdit,
  onDelete,
}: AccountCardDeckProps) {
  const currency = useCurrency()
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
          const cardPreset = resolveAccountCard(acc)

          if (cardPreset) {
            return (
              <motion.button
                key={acc.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onSelect?.(acc)}
                role="listitem"
                className="relative flex aspect-[1.586/1] flex-col justify-between overflow-hidden rounded-2xl p-3 text-left shadow-sm ring-1 ring-white/15 transition-transform"
              >
                <img
                  src={cardPreset.image}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/45"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex items-center gap-1.5">
                  <span className="truncate rounded-full bg-black/40 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-sm ring-1 ring-white/15">
                    {acc.name}
                  </span>
                </div>

                <span className="relative z-10 text-base font-bold tabular-nums text-white drop-shadow-sm">
                  {formatCurrency(acc.balance, currency)}
                </span>
              </motion.button>
            )
          }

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
                {formatCurrency(acc.balance, currency)}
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
        const cardPreset = resolveAccountCard(acc)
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
              "relative cursor-pointer overflow-hidden rounded-2xl p-4 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
              cardPreset
                ? cn(
                    "flex flex-col justify-between ring-1 ring-white/15",
                    isExpanded ? "min-h-[176px]" : "min-h-[84px]"
                  )
                : "glass-floating",
              idx > 0 && (prevExpanded ? "mt-3" : "-mt-10")
            )}
            style={
              cardPreset
                ? undefined
                : {
                    backgroundImage: `linear-gradient(135deg, ${color}38 0%, ${color}12 55%, transparent 100%)`,
                    borderColor: `${color}45`,
                  }
            }
          >
            {cardPreset ? (
              <>
                <img
                  src={cardPreset.image}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/55"
                  aria-hidden="true"
                />
              </>
            ) : (
              <div
                className="pointer-events-none absolute -right-3 -bottom-3 opacity-[0.08]"
                style={{ color }}
                aria-hidden="true"
              >
                <AccountIcon icon={acc.icon} className="h-24 w-24" />
              </div>
            )}

            <div className="relative z-10 flex items-center justify-between gap-2">
              {cardPreset ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md ring-1 ring-white/15">
                  <AccountIcon icon={acc.icon} className="h-4 w-4" />
                  {acc.name}
                </span>
              ) : (
                <AccountBadge account={acc} size="md" />
              )}
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold tabular-nums",
                  cardPreset
                    ? "bg-black/50 text-white backdrop-blur-md ring-1 ring-white/15"
                    : "bg-background/80 text-foreground ring-1 ring-border/60"
                )}
              >
                {formatCurrency(acc.balance, currency)}
              </span>
            </div>

            {isExpanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16 }}
                className="relative z-10 mt-4 flex items-end justify-between gap-2"
              >
                <p
                  className={cn(
                    "text-2xl font-bold tabular-nums",
                    cardPreset ? "text-white drop-shadow-sm" : "text-foreground"
                  )}
                >
                  {formatCurrency(acc.balance, currency)}
                </p>
                <div className="flex items-center gap-1">
                  {onSelect && (
                    <Button
                      type="button"
                      variant={cardPreset ? "ghost" : "glass"}
                      size="sm"
                      className={cn(
                        cardPreset &&
                          "border border-white/15 bg-black/45 text-white backdrop-blur-md hover:bg-black/65 hover:text-white"
                      )}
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
                      variant={cardPreset ? "ghost" : "glass"}
                      size="icon-sm"
                      className={cn(
                        cardPreset &&
                          "border border-white/15 bg-black/45 text-white backdrop-blur-md hover:bg-black/65 hover:text-white"
                      )}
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
