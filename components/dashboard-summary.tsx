"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowUpRight, Check, ChevronDown, Layers, TrendingDown, TrendingUp } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { AnimatedCurrency } from "@/components/animated-currency"
import { AccountIcon } from "@/components/account-badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency } from "@/lib/currency"
import { isInflow } from "@/lib/transaction-math"
import { cn } from "@/lib/utils"
import type { Account, Transaction } from "@/lib/db"

const STORAGE_PREFIX = "lifedeck-summary-account:"

type DashboardSummaryProps = {
  spaceId: string
  accounts: Account[]
  transactions: Transaction[]
  loading?: boolean
}

export function DashboardSummary({ spaceId, accounts, transactions, loading }: DashboardSummaryProps) {
  const currency = useCurrency()
  const [selectedScope, setSelectedScope] = useState<string>("total")

  useEffect(() => {
    if (!spaceId || typeof window === "undefined") {
      setSelectedScope("total")
      return
    }
    try {
      const saved = localStorage.getItem(STORAGE_PREFIX + spaceId)
      setSelectedScope(saved || "total")
    } catch {
      setSelectedScope("total")
    }
  }, [spaceId])

  function handleSelectScope(scope: string) {
    setSelectedScope(scope)
    if (!spaceId || typeof window === "undefined") return
    try {
      localStorage.setItem(STORAGE_PREFIX + spaceId, scope)
    } catch {
      // Ignore storage quota errors
    }
  }

  const selectedAccount = useMemo(
    () => (selectedScope === "total" ? undefined : accounts.find((a) => a.id === selectedScope)),
    [accounts, selectedScope]
  )
  const activeScope = selectedAccount ? selectedAccount.id : "total"

  const { allAccountsBalance, displayedBalance, monthlyIncome, monthlyExpense } = useMemo(() => {
    const total = accounts.reduce((sum, a) => sum + a.balance, 0)
    const balance = selectedAccount ? selectedAccount.balance : total
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()

    let income = 0
    let expense = 0

    for (const tx of transactions) {
      const d = new Date(tx.loggedAt)
      if (d.getFullYear() !== year || d.getMonth() !== month) continue
      if (selectedAccount) {
        if (tx.accountId !== selectedAccount.id) continue
        if (tx.type === "income" || (tx.type === "transfer" && isInflow(tx.type, tx.transferDirection))) {
          income += tx.amount
        } else if (tx.type === "expense" || (tx.type === "transfer" && !isInflow(tx.type, tx.transferDirection))) {
          expense += tx.amount
        }
      } else {
        if (tx.type === "income") income += tx.amount
        else if (tx.type === "expense") expense += tx.amount
      }
    }

    return {
      allAccountsBalance: total,
      displayedBalance: balance,
      monthlyIncome: income,
      monthlyExpense: expense,
    }
  }, [accounts, transactions, selectedAccount])

  const prevBalanceRef = useRef<number | null>(null)
  const prevScopeRef = useRef<string>(activeScope)
  const [pulse, setPulse] = useState<"income" | "expense" | null>(null)

  useEffect(() => {
    if (loading) return
    if (prevScopeRef.current !== activeScope) {
      prevScopeRef.current = activeScope
      prevBalanceRef.current = displayedBalance
      return
    }
    if (prevBalanceRef.current === null) {
      prevBalanceRef.current = displayedBalance
      return
    }
    if (prevBalanceRef.current !== displayedBalance) {
      const dir = displayedBalance > prevBalanceRef.current ? "income" : "expense"
      prevBalanceRef.current = displayedBalance
      setPulse(dir)
      const timer = setTimeout(() => setPulse(null), 650)
      return () => clearTimeout(timer)
    }
  }, [displayedBalance, activeScope, loading])

  const glowColor = selectedAccount?.color || "var(--accent-color)"

  return (
    <section aria-label="Financial summary">
      <motion.div
        animate={pulse ? { scale: [1, 1.015, 1] } : { scale: 1 }}
        transition={{ duration: 0.35, times: [0, 0.4, 1], ease: "easeOut" }}
        className={cn(
          "relative overflow-hidden rounded-3xl glass-floating p-5 transition-shadow duration-300",
          pulse === "income" && "ring-1 ring-success/40",
          pulse === "expense" && "ring-1 ring-destructive/35"
        )}
        style={{
          backgroundImage: `radial-gradient(85% 90% at 0% 0%, color-mix(in oklch, ${glowColor} 16%, transparent), transparent 65%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          {accounts.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="inline-flex min-h-8 max-w-[65%] cursor-pointer items-center gap-1.5 rounded-full bg-foreground/[0.06] px-2.5 py-1 text-xs font-semibold tracking-wider text-foreground ring-1 ring-border/60 transition-colors outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Select balance display scope"
              >
                {selectedAccount ? (
                  <>
                    <span
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: `${selectedAccount.color || "#6B7280"}25`,
                        color: selectedAccount.color || "#6B7280",
                      }}
                      aria-hidden="true"
                    >
                      <AccountIcon icon={selectedAccount.icon} className="h-3 w-3" />
                    </span>
                    <span className="truncate">{selectedAccount.name}</span>
                  </>
                ) : (
                  <>
                    <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate uppercase">Total Balance</span>
                  </>
                )}
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </DropdownMenuTrigger>

              <DropdownMenuContent className="w-64 rounded-xl glass-floating p-1.5" align="start" sideOffset={6}>
                <DropdownMenuItem
                  onClick={() => handleSelectScope("total")}
                  className={cn(
                    "min-h-12 cursor-pointer gap-2.5 rounded-lg px-3 py-2",
                    activeScope === "total"
                      ? "bg-accent-color/15 text-accent-color focus:bg-accent-color/20 focus:text-accent-color"
                      : "text-popover-foreground"
                  )}
                >
                  <span
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.08] text-foreground"
                    aria-hidden="true"
                  >
                    <Layers className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">Total Balance</p>
                    <p className={cn("truncate text-xs tabular-nums", activeScope === "total" ? "text-accent-color/80" : "text-muted-foreground")}>
                      {formatCurrency(allAccountsBalance, currency)}
                    </p>
                  </div>
                  {activeScope === "total" && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1" />

                {accounts.map((acc) => {
                  const color = acc.color || "#6B7280"
                  const isActive = activeScope === acc.id
                  return (
                    <DropdownMenuItem
                      key={acc.id}
                      onClick={() => handleSelectScope(acc.id)}
                      className={cn(
                        "min-h-12 cursor-pointer gap-2.5 rounded-lg px-3 py-2",
                        isActive
                          ? "bg-accent-color/15 text-accent-color focus:bg-accent-color/20 focus:text-accent-color"
                          : "text-popover-foreground"
                      )}
                    >
                      <span
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: `${color}20`, color }}
                        aria-hidden="true"
                      >
                        <AccountIcon icon={acc.icon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{acc.name}</p>
                        <p className={cn("truncate text-xs tabular-nums", isActive ? "text-accent-color/80" : "text-muted-foreground")}>
                          {formatCurrency(acc.balance, currency)}
                        </p>
                      </div>
                      {isActive && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Balance
            </span>
          )}
          <Link
            href="/reports"
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-foreground/[0.06] px-3 py-1 text-xs font-medium text-foreground ring-1 ring-border/60 transition-colors hover:bg-foreground/10"
          >
            Reports <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-1.5">
          {loading ? (
            <Skeleton className="h-9 w-44" />
          ) : (
            <p
              className={cn(
                "text-3xl font-bold tracking-tight tabular-nums",
                displayedBalance < 0 ? "text-destructive" : "text-foreground"
              )}
            >
              <AnimatedCurrency value={displayedBalance} currency={currency} variant="rolling" />
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-2xl bg-foreground/[0.04] px-3 py-2.5 ring-1 ring-border/50 transition-colors duration-300",
              pulse === "income" && "bg-success/10 ring-success/40"
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground">Income (mo)</p>
              {loading ? (
                <Skeleton className="mt-1 h-4 w-20" />
              ) : (
                <p className="truncate text-sm font-semibold tabular-nums text-success">
                  <AnimatedCurrency value={monthlyIncome} currency={currency} signed />
                </p>
              )}
            </div>
          </div>

          <div
            className={cn(
              "flex items-center gap-2.5 rounded-2xl bg-foreground/[0.04] px-3 py-2.5 ring-1 ring-border/50 transition-colors duration-300",
              pulse === "expense" && "bg-destructive/10 ring-destructive/35"
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground">Spent (mo)</p>
              {loading ? (
                <Skeleton className="mt-1 h-4 w-20" />
              ) : (
                <p className="truncate text-sm font-semibold tabular-nums text-destructive">
                  <AnimatedCurrency value={-monthlyExpense} currency={currency} />
                </p>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  )
}
