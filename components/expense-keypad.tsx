"use client"

import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Check, Delete } from "lucide-react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { matchCategory } from "@/lib/categories"
import { PhosphorIcon } from "@/components/phosphor-icon"
import { AccountIcon } from "@/components/account-badge"
import { useCurrency } from "@/hooks/use-currency"
import {
  formatCurrency,
  formatKeypadDisplay,
  getCurrencySymbol,
  isZeroDecimalCurrency,
} from "@/lib/currency"
import type { Account, Category } from "@/lib/db"

type ExpenseKeypadProps = {
  onAmount: (amount: number, accountId?: string, categoryId?: string, note?: string, txType?: "expense" | "income") => void
  onClose: () => void
  accounts: Account[]
  categories: Category[]
  keywordMap: Map<string, string>
}

export function ExpenseKeypad({ onAmount, onClose, accounts, categories, keywordMap }: ExpenseKeypadProps) {
  const currency = useCurrency()
  const currencySymbol = getCurrencySymbol(currency)
  const zeroDecimal = isZeroDecimalCurrency(currency)

  const [display, setDisplay] = useState("")
  const [note, setNote] = useState("")
  const [txType, setTxType] = useState<"expense" | "income">("expense")
  const [selectedAccountId, setSelectedAccountId] = useState<string | undefined>(
    () => accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id
  )
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>()
  const [saved, setSaved] = useState(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!selectedAccountId && accounts.length > 0) {
      setSelectedAccountId(accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id)
    }
  }, [accounts, selectedAccountId])

  const keys = useMemo(
    () => [
      ["1", "2", "3"],
      ["4", "5", "6"],
      ["7", "8", "9"],
      [zeroDecimal ? "000" : ".", "0", "⌫"],
    ],
    [zeroDecimal]
  )

  const handleNoteChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setNote(next)
    if (!selectedCategoryId || !next) {
      const matched = matchCategory(next, keywordMap)
      if (matched) setSelectedCategoryId(matched)
    }
  }, [keywordMap, selectedCategoryId])

  const handleKey = useCallback((key: string) => {
    if (saved) return
    if (document.activeElement instanceof HTMLInputElement) {
      document.activeElement.blur()
    }
    haptics.tap()
    setDisplay((prev) => {
      if (key === "⌫") {
        return prev.slice(0, -1)
      }
      if (key === "000") {
        if (!prev || prev === "0") return prev
        if (prev.length + 3 > 12) return prev
        return prev + "000"
      }
      if (key === ".") {
        if (prev.includes(".")) return prev
        return prev === "" ? "0." : prev + "."
      }
      if (prev === "0") {
        return key === "0" ? prev : key
      }
      if (prev.includes(".")) {
        const [, dec = ""] = prev.split(".")
        if (dec.length >= 2) return prev
      }
      if (prev.length >= 12) return prev
      return prev + key
    })
  }, [saved])

  const numericAmount = parseFloat(display)
  const canSubmit = !isNaN(numericAmount) && numericAmount > 0

  const handleSubmit = useCallback(() => {
    if (saved) return
    const num = parseFloat(display)
    if (!isNaN(num) && num > 0) {
      haptics.success()
      setSaved(true)
      saveTimerRef.current = setTimeout(() => {
        onAmount(num, selectedAccountId, selectedCategoryId, note.trim() || undefined, txType)
        setDisplay("")
        setNote("")
        setSaved(false)
      }, 340)
    }
  }, [display, note, onAmount, saved, selectedAccountId, selectedCategoryId, txType])

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 22, mass: 0.85 }}
      className="mx-auto flex min-h-0 w-full max-w-sm flex-col gap-3 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 touch-manipulation"
      role="group"
      aria-label="Numeric keypad"
    >
      {/* 1. Transaction Type Spring Toggle */}
      <div
        role="radiogroup"
        aria-label="Transaction type"
        className="grid w-full shrink-0 grid-cols-2 rounded-full glass-surface p-1"
      >
        {(["expense", "income"] as const).map((typeOpt) => {
          const active = txType === typeOpt
          return (
            <button
              key={typeOpt}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTxType(typeOpt)}
              className={cn(
                "relative min-h-11 rounded-full py-1.5 text-xs font-medium transition-colors",
                active
                  ? typeOpt === "expense"
                    ? "text-destructive-foreground"
                    : "text-success-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="keypad-txtype-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={cn(
                    "absolute inset-0 rounded-full shadow-sm",
                    typeOpt === "expense" ? "bg-destructive" : "bg-success"
                  )}
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{typeOpt === "expense" ? "Expense" : "Income"}</span>
            </button>
          )
        })}
      </div>

      {/* 2. Hero Amount Readout */}
      <div className="flex h-14 w-full shrink-0 items-baseline justify-center gap-1" aria-live="polite" aria-atomic="true">
        <span className="text-xl font-medium text-muted-foreground">
          {currencySymbol}
        </span>
        <span
          className={cn(
            "text-4xl font-bold tracking-tight tabular-nums transition-colors",
            canSubmit ? "text-foreground" : "text-muted-foreground/40"
          )}
        >
          {formatKeypadDisplay(display, currency)}
        </span>
      </div>

      {/* 3. Note Input */}
      <Input
        value={note}
        onChange={handleNoteChange}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
        enterKeyHint="done"
        placeholder="Add a note..."
        className="h-11 w-full shrink-0 rounded-2xl glass-surface border-0 px-4 text-base md:text-sm shadow-none focus-visible:ring-2"
        aria-label="Transaction note"
      />

      {/* 4. Category Chips (single-level pill, hidden scrollbar) */}
      {categories.length > 0 && (
        <div
          className="flex w-full shrink-0 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="radiogroup"
          aria-label="Category"
        >
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(active ? undefined : cat.id)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors",
                  active
                    ? "bg-accent-color text-accent-color-foreground shadow-sm"
                    : "glass-surface text-foreground/85 hover:bg-foreground/[0.06]"
                )}
                role="radio"
                aria-checked={active}
              >
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                  style={!active && cat.color ? { color: cat.color } : undefined}
                  aria-hidden="true"
                >
                  <PhosphorIcon name={cat.icon || "tag"} className="h-3.5 w-3.5" />
                </span>
                <span>{cat.name}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* 5. Account Chips (single-level pill, hidden scrollbar) */}
      {accounts.length > 0 && (
        <div
          className="flex w-full shrink-0 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="radiogroup"
          aria-label="Payment source"
        >
          {accounts.map((account) => {
            const active = selectedAccountId === account.id
            return (
              <button
                key={account.id}
                type="button"
                onClick={() => setSelectedAccountId(account.id)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors",
                  active
                    ? "bg-accent-color text-accent-color-foreground shadow-sm"
                    : "glass-surface text-foreground/85 hover:bg-foreground/[0.06]"
                )}
                role="radio"
                aria-checked={active}
              >
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                  style={!active && account.color ? { color: account.color } : undefined}
                  aria-hidden="true"
                >
                  <AccountIcon icon={account.icon} className="h-3.5 w-3.5" />
                </span>
                <span>{account.name}</span>
                <span className="opacity-70 tabular-nums">
                  {formatCurrency(account.balance, currency)}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* 6. 3-Column Glass Numeric Keypad */}
      <div className="flex w-full shrink-0 flex-col gap-2" role="grid" aria-label="Keypad">
        {keys.map((row) => (
          <div key={row.join("")} className="grid grid-cols-3 gap-2" role="row">
            {row.map((key) => (
              <motion.div
                key={key}
                whileTap={{ scale: 0.9 }}
                transition={{ type: "spring", stiffness: 550, damping: 18 }}
                role="gridcell"
              >
                <Button
                  type="button"
                  variant="glass"
                  onClick={() => handleKey(key)}
                  className={cn(
                    "h-[52px] w-full touch-manipulation select-none rounded-2xl text-xl font-semibold active:scale-100",
                    key === "⌫" && "text-muted-foreground",
                    key === "000" && "text-base font-semibold"
                  )}
                  aria-label={key === "⌫" ? "Delete" : key === "." ? "Decimal point" : key}
                >
                  {key === "⌫" ? <Delete className="h-5 w-5" aria-hidden="true" /> : key}
                </Button>
              </motion.div>
            ))}
          </div>
        ))}
      </div>

      {/* 7. Cancel & Save Row */}
      <div className="grid w-full shrink-0 grid-cols-2 gap-2.5 pt-1">
        <Button
          type="button"
          variant="glass"
          size="lg"
          onClick={onClose}
          disabled={saved}
          className="h-12 rounded-2xl text-muted-foreground"
          aria-label="Cancel and close keypad"
        >
          Cancel
        </Button>
        <motion.div
          animate={saved ? { scale: [0.92, 1.05, 1] } : { scale: 1 }}
          transition={{ duration: 0.3, times: [0, 0.45, 1], ease: "easeOut" }}
        >
          <Button
            type="button"
            size="lg"
            onClick={handleSubmit}
            disabled={!canSubmit && !saved}
            className={cn(
              "h-12 w-full rounded-2xl transition-colors",
              saved && "bg-success text-success-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.28),0_4px_14px_-4px_color-mix(in_oklch,var(--success)_45%,transparent)] hover:brightness-100"
            )}
            aria-label={saved ? "Saved" : canSubmit ? `Save ${txType} of ${formatCurrency(numericAmount, currency)}` : `Save ${txType}`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {saved ? (
                <motion.span
                  key="saved"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 520, damping: 20 }}
                  className="inline-flex items-center gap-1.5"
                >
                  <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Saved</span>
                </motion.span>
              ) : (
                <motion.span
                  key="save"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.12 }}
                >
                  Save
                </motion.span>
              )}
            </AnimatePresence>
          </Button>
        </motion.div>
      </div>
    </motion.div>
  )
}
