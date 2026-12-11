"use client"

import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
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

const CARD_HEIGHT = 204
const STACK_PEEK = 54
const DOCKED_PEEK = 48
const DOCKED_GAP = 16
const DOCKED_TAIL = 24
const WALLET_SPRING = { type: "spring" as const, stiffness: 320, damping: 30, mass: 0.85 }

export function AccountCardDeck({
  accounts,
  variant,
  limit,
  onSelect,
  onEdit,
  onDelete,
}: AccountCardDeckProps) {
  const currency = useCurrency()
  const [focusedId, setFocusedId] = useState<string | null>(null)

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

  const activeFocusedId =
    focusedId && accounts.some((a) => a.id === focusedId) ? focusedId : null
  const otherAccounts = activeFocusedId
    ? accounts.filter((a) => a.id !== activeFocusedId)
    : []

  const containerHeight =
    accounts.length <= 1
      ? CARD_HEIGHT
      : activeFocusedId
        ? CARD_HEIGHT + DOCKED_GAP + otherAccounts.length * DOCKED_PEEK + DOCKED_TAIL
        : (accounts.length - 1) * STACK_PEEK + CARD_HEIGHT

  return (
    <motion.div
      role="list"
      aria-label="Account wallet deck"
      className="relative w-full overflow-hidden rounded-2xl"
      animate={{ height: containerHeight }}
      transition={WALLET_SPRING}
    >
      {accounts.map((acc, idx) => {
        const color = acc.color || "#6B7280"
        const cardPreset = resolveAccountCard(acc)

        let y = 0
        let scale = 1
        let zIndex = idx + 1
        let isShowingFull = idx === accounts.length - 1

        if (accounts.length <= 1) {
          y = 0
          scale = 1
          zIndex = 1
          isShowingFull = true
        } else if (activeFocusedId) {
          if (acc.id === activeFocusedId) {
            y = 0
            scale = 1
            zIndex = accounts.length + 10
            isShowingFull = true
          } else {
            const otherIdx = otherAccounts.findIndex((a) => a.id === acc.id)
            y = CARD_HEIGHT + DOCKED_GAP + otherIdx * DOCKED_PEEK
            scale = Math.max(0.92, 0.97 - (otherAccounts.length - 1 - otherIdx) * 0.015)
            zIndex = otherIdx + 1
            isShowingFull = false
          }
        } else {
          y = idx * STACK_PEEK
          scale = Math.max(0.92, 1 - (accounts.length - 1 - idx) * 0.015)
          zIndex = idx + 1
          isShowingFull = idx === accounts.length - 1
        }

        const handleToggleFocus = () => {
          if (accounts.length <= 1) return
          setFocusedId((prev) => (prev === acc.id ? null : acc.id))
        }

        return (
          <motion.div
            key={acc.id}
            role="listitem"
            tabIndex={0}
            animate={{ y, scale }}
            whileTap={{ scale: scale * 0.985 }}
            transition={WALLET_SPRING}
            onClick={handleToggleFocus}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                handleToggleFocus()
              }
            }}
            className={cn(
              "absolute inset-x-0 top-0 flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-4 shadow-[0_-6px_20px_rgba(0,0,0,0.32)] outline-none focus-visible:ring-2 focus-visible:ring-ring",
              cardPreset
                ? "ring-1 ring-white/15"
                : "border bg-card/95 backdrop-blur-xl"
            )}
            style={{
              height: CARD_HEIGHT,
              zIndex,
              transformOrigin: "top center",
              ...(cardPreset
                ? {}
                : {
                    backgroundImage: `linear-gradient(135deg, ${color}42 0%, ${color}18 55%, transparent 100%)`,
                    borderColor: `${color}55`,
                  }),
            }}
          >
            {cardPreset ? (
              <>
                <img
                  src={cardPreset.image}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/50"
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

              <AnimatePresence initial={false}>
                {!isShowingFull && (
                  <motion.span
                    key="peek-balance"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.14 }}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-bold tabular-nums",
                      cardPreset
                        ? "bg-black/50 text-white backdrop-blur-md ring-1 ring-white/15"
                        : "bg-background/85 text-foreground ring-1 ring-border/60"
                    )}
                  >
                    {formatCurrency(acc.balance, currency)}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence initial={false}>
              {isShowingFull && (
                <motion.div
                  key="full-footer"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                  className="relative z-10 flex items-end justify-between gap-2"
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
            </AnimatePresence>
          </motion.div>
        )
      })}
    </motion.div>
  )
}
