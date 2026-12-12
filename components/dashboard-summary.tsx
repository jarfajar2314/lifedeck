"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { AnimatedCurrency } from "@/components/animated-currency"
import { useCurrency } from "@/hooks/use-currency"
import { cn } from "@/lib/utils"
import type { Account, Transaction } from "@/lib/db"

type DashboardSummaryProps = {
  accounts: Account[]
  transactions: Transaction[]
  loading?: boolean
}

export function DashboardSummary({ accounts, transactions, loading }: DashboardSummaryProps) {
  const currency = useCurrency()
  const { totalBalance, monthlyIncome, monthlyExpense } = useMemo(() => {
    const balance = accounts.reduce((sum, a) => sum + a.balance, 0)
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()

    let income = 0
    let expense = 0

    for (const tx of transactions) {
      const d = new Date(tx.loggedAt)
      if (d.getFullYear() !== year || d.getMonth() !== month) continue
      if (tx.type === "income") income += tx.amount
      else if (tx.type === "expense") expense += tx.amount
    }

    return { totalBalance: balance, monthlyIncome: income, monthlyExpense: expense }
  }, [accounts, transactions])

  const prevBalanceRef = useRef<number | null>(null)
  const [pulse, setPulse] = useState<"income" | "expense" | null>(null)

  useEffect(() => {
    if (loading) return
    if (prevBalanceRef.current === null) {
      prevBalanceRef.current = totalBalance
      return
    }
    if (prevBalanceRef.current !== totalBalance) {
      const dir = totalBalance > prevBalanceRef.current ? "income" : "expense"
      prevBalanceRef.current = totalBalance
      setPulse(dir)
      const timer = setTimeout(() => setPulse(null), 650)
      return () => clearTimeout(timer)
    }
  }, [totalBalance, loading])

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
          backgroundImage:
            "radial-gradient(85% 90% at 0% 0%, color-mix(in oklch, var(--accent-color) 16%, transparent), transparent 65%)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Balance
          </span>
          <Link
            href="/reports"
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-foreground/[0.06] px-3 py-1 text-xs font-medium text-foreground ring-1 ring-border/60 transition-colors hover:bg-foreground/10"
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
                totalBalance < 0 ? "text-destructive" : "text-foreground"
              )}
            >
              <AnimatedCurrency value={totalBalance} currency={currency} variant="rolling" />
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
