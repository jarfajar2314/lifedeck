"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { useTransactions } from "@/hooks/use-db"
import { cn } from "@/lib/utils"
import { TransactionDetail } from "@/components/transaction-detail"
import { TransferDetail, type MergedTransfer } from "@/components/transfer-detail"
import { Skeleton } from "@/components/ui/skeleton"
import { WalletMinimal } from "lucide-react"
import { AccountBadge } from "@/components/account-badge"
import { PhosphorIcon, hasPhosphorIcon } from "@/components/phosphor-icon"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency } from "@/lib/currency"
import { type Transaction, type Account, type Category } from "@/lib/db"
import { isInflow } from "@/lib/transaction-math"
import { type DateRange, dayBucketLabel, formatRangeLabel } from "@/lib/date-filter"

type DateHeader = {
  isHeader: true
  id: string
  label: string
}

type RowItem = Transaction | MergedTransfer | DateHeader

type TransactionListProps = {
  spaceId: string
  limit?: number
  accounts: Account[]
  categories: Category[]
  accountFilter?: string
  categoryFilter?: string
  dateRange?: DateRange
  groupByDate?: boolean
}

export function TransactionList({ spaceId, limit, accounts, categories, accountFilter, categoryFilter, dateRange, groupByDate }: TransactionListProps) {
  const currency = useCurrency()
  const { items, loading, update, remove, updateTransfer, removeTransfer } = useTransactions(spaceId)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const [selectedTransfer, setSelectedTransfer] = useState<MergedTransfer | null>(null)
  const seenIdsRef = useRef<Set<string> | null>(null)
  const highlightTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    seenIdsRef.current = null
    setHighlightedIds(new Set())
  }, [spaceId])

  useEffect(() => {
    return () => {
      highlightTimersRef.current.forEach(clearTimeout)
    }
  }, [])

  useEffect(() => {
    if (loading) return
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(items.map((t) => t.id))
      return
    }
    const added = items.filter((t) => !seenIdsRef.current!.has(t.id))
    if (added.length === 0) return

    for (const t of added) seenIdsRef.current.add(t.id)
    const addedIds = added.map((t) => t.id)
    setHighlightedIds((prev) => {
      const next = new Set(prev)
      for (const id of addedIds) next.add(id)
      return next
    })
    const timer = setTimeout(() => {
      setHighlightedIds((prev) => {
        const next = new Set(prev)
        for (const id of addedIds) next.delete(id)
        return next
      })
    }, 950)
    highlightTimersRef.current.push(timer)
  }, [items, loading])

  async function handleUpdateTransfer(
    pairId: string,
    sourceTxId: string,
    targetTxId: string,
    updates: { amount: number; sourceId: string; targetId: string; note?: string }
  ) {
    const fromName = accountMap.get(updates.sourceId)?.name ?? "?"
    const toName = accountMap.get(updates.targetId)?.name ?? "?"
    await updateTransfer(pairId, sourceTxId, targetTxId, {
      amount: updates.amount,
      fromAccountId: updates.sourceId,
      toAccountId: updates.targetId,
      outNote: updates.note ?? `Transfer to ${toName}`,
      inNote: updates.note ?? `Transfer from ${fromName}`,
    })
  }

  async function handleDeleteTransfer(pairId: string, sourceTxId: string, targetTxId: string) {
    await removeTransfer(pairId, sourceTxId, targetTxId)
  }

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const hasFilters = Boolean(accountFilter || categoryFilter || dateRange !== undefined)

  const { displayed, totalExpenses, totalIncome } = useMemo(() => {
    let filtered = items

    if (accountFilter) {
      filtered = filtered.filter((t) => t.accountId === accountFilter)
    }

    if (categoryFilter) {
      filtered = filtered.filter((t) => t.categoryId === categoryFilter)
    }

    if (dateRange) {
      const from = dateRange.from.getTime()
      const to = dateRange.to.getTime()
      filtered = filtered.filter((t) => {
        const ts = new Date(t.loggedAt).getTime()
        return ts >= from && ts <= to
      })
    }

    const pairBuckets = new Map<string, Transaction[]>()
    for (const tx of filtered) {
      if (tx.type === "transfer" && tx.transferPairId) {
        const list = pairBuckets.get(tx.transferPairId)
        if (list) list.push(tx)
        else pairBuckets.set(tx.transferPairId, [tx])
      }
    }

    const paired = new Set<string>()
    const merged: Array<Transaction | MergedTransfer> = []

    for (const tx of filtered) {
      if (paired.has(tx.id)) continue
      if (tx.type === "transfer" && tx.transferPairId) {
        const bucket = pairBuckets.get(tx.transferPairId)
        const match = bucket?.find((t) => t.id !== tx.id && !paired.has(t.id))
        if (match) {
          paired.add(tx.id)
          paired.add(match.id)
          const outLeg = tx.transferDirection === "out" ? tx : match
          const inLeg = tx.transferDirection === "out" ? match : tx
          const isDefaultNote = /^Transfer to /.test(outLeg.note ?? "")
          merged.push({
            isMerged: true,
            id: outLeg.id,
            transferPairId: outLeg.transferPairId ?? "",
            sourceId: outLeg.accountId ?? "",
            targetId: inLeg.accountId ?? "",
            amount: outLeg.amount,
            fromName: accountMap.get(outLeg.accountId ?? "")?.name ?? "?",
            toName: accountMap.get(inLeg.accountId ?? "")?.name ?? "?",
            note: isDefaultNote ? (outLeg.note?.replace(/^Transfer to /, "") || "Transfer") : (outLeg.note || "Transfer"),
            rawNote: isDefaultNote ? "" : (outLeg.note ?? ""),
            loggedAt: outLeg.loggedAt,
            sourceTxId: outLeg.id,
            targetTxId: inLeg.id,
          })
          continue
        }
      }
      merged.push(tx)
    }

    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const summarySource = hasFilters
      ? filtered
      : filtered.filter((t) => {
          const d = new Date(t.loggedAt)
          return d.getFullYear() === currentYear && d.getMonth() === currentMonth
        })

    const expenses = summarySource
      .filter((t) => t.type === "expense" || (accountFilter && t.type === "transfer" && !isInflow(t.type, t.transferDirection)))
      .reduce((sum, t) => sum + t.amount, 0)

    const income = summarySource
      .filter((t) => t.type === "income" || (accountFilter && t.type === "transfer" && isInflow(t.type, t.transferDirection)))
      .reduce((sum, t) => sum + t.amount, 0)

    const sliced = limit ? merged.slice(0, limit) : merged

    let withHeaders: RowItem[] = sliced
    if (groupByDate) {
      withHeaders = []
      let lastLabel: string | null = null
      for (const row of sliced) {
        const label = dayBucketLabel(new Date(row.loggedAt))
        if (label !== lastLabel) {
          withHeaders.push({ isHeader: true, id: `header-${label}-${row.id}`, label })
          lastLabel = label
        }
        withHeaders.push(row)
      }
    }

    return {
      displayed: withHeaders,
      hasMore: limit ? merged.length > limit : false,
      totalExpenses: expenses,
      totalIncome: income,
    }
  }, [items, accountMap, limit, accountFilter, categoryFilter, dateRange, groupByDate, hasFilters])

  if (loading) {
    return (
      <div className="flex flex-col gap-1" role="status" aria-live="polite" aria-label="Loading transactions">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="flex-1 flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-2.5 w-16" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    )
  }

  if (displayed.length === 0) {
    const filterParts = [
      dateRange !== undefined && formatRangeLabel(dateRange),
      accountFilter && accountMap.get(accountFilter)?.name,
      categoryFilter && categoryMap.get(categoryFilter)?.name,
    ].filter((p): p is string => Boolean(p))
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
        <WalletMinimal className="h-5 w-5 opacity-50" aria-hidden="true" />
        <p>{filterParts.length > 0 ? `No transactions for ${filterParts.join(", ")}` : "No transactions yet"}</p>
      </div>
    )
  }

  const liveSelected = selected ? items.find((t) => t.id === selected.id) ?? selected : null
  const liveSelectedTransfer: MergedTransfer | null = selectedTransfer
    ? (() => {
        const outLeg = items.find((t) => t.id === selectedTransfer.sourceTxId)
        const inLeg = items.find((t) => t.id === selectedTransfer.targetTxId)
        if (!outLeg || !inLeg) return selectedTransfer
        const isDefaultNote = /^Transfer to /.test(outLeg.note ?? "")
        return {
          isMerged: true,
          id: outLeg.id,
          transferPairId: outLeg.transferPairId ?? "",
          sourceId: outLeg.accountId ?? "",
          targetId: inLeg.accountId ?? "",
          amount: outLeg.amount,
          fromName: accountMap.get(outLeg.accountId ?? "")?.name ?? "?",
          toName: accountMap.get(inLeg.accountId ?? "")?.name ?? "?",
          note: isDefaultNote ? (outLeg.note?.replace(/^Transfer to /, "") || "Transfer") : (outLeg.note || "Transfer"),
          rawNote: isDefaultNote ? "" : (outLeg.note ?? ""),
          loggedAt: outLeg.loggedAt,
          sourceTxId: outLeg.id,
          targetTxId: inLeg.id,
        }
      })()
    : null

  return (
    <>
      <div className="flex flex-col gap-1" role="region" aria-label="Transactions">
        <div className="flex items-center justify-between px-1 pb-2">
          <span className="text-xs text-muted-foreground">
            {hasFilters ? "Total (Filtered)" : "This Month"}
          </span>
          <div className="flex items-center gap-2 text-sm font-semibold tabular-nums">
            {hasFilters ? (
              <>
                {totalIncome > 0 && (
                  <span className="text-success" aria-label={`Total income: ${formatCurrency(totalIncome, currency)}`}>
                    {formatCurrency(totalIncome, currency, { signed: true })}
                  </span>
                )}
                {totalExpenses > 0 && (
                  <span className="text-destructive" aria-label={`Total expenses: ${formatCurrency(totalExpenses, currency)}`}>
                    {formatCurrency(-totalExpenses, currency)}
                  </span>
                )}
                {totalIncome === 0 && totalExpenses === 0 && (
                  <span className="text-muted-foreground">{formatCurrency(0, currency)}</span>
                )}
              </>
            ) : (
              <span className="text-destructive" aria-label={`Total expenses: ${formatCurrency(totalExpenses, currency)}`}>
                {formatCurrency(-totalExpenses, currency)}
              </span>
            )}
          </div>
        </div>
        <ul className="flex flex-col gap-0.5" aria-label="Transaction list">
          <AnimatePresence>
            {displayed.map((row, i) => {
              const animateList = displayed.length <= 40
              const staggerDelay = animateList && i < 12 ? i * 0.035 : 0
              if ("isHeader" in row) {
                return (
                  <motion.li
                    key={row.id}
                    layout={animateList}
                    initial={animateList ? { opacity: 0, y: 10 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    transition={{ type: "spring", stiffness: 420, damping: 26, delay: staggerDelay }}
                    className="px-2 pt-3 pb-1 text-xs font-semibold text-muted-foreground first:pt-1"
                  >
                    {row.label}
                  </motion.li>
                )
              }
              if ("isMerged" in row) {
                return (
                  <motion.li
                    key={row.id}
                    layout={animateList}
                    initial={animateList ? { opacity: 0, y: 16, scale: 0.96 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
                    transition={{ type: "spring", stiffness: 400, damping: 22, mass: 0.85, delay: staggerDelay }}
                  >
                    <button
                      onClick={() => setSelectedTransfer(row)}
                      className="relative flex w-full items-center justify-between overflow-hidden rounded-xl px-3 py-2.5 transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:bg-secondary/50 active:scale-[0.97]"
                    >
                      {highlightedIds.has(row.id) && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ opacity: 0.24 }}
                          animate={{ opacity: 0 }}
                          transition={{ duration: 0.9, ease: "easeOut" }}
                          className="pointer-events-none absolute inset-0 rounded-xl bg-accent-color"
                        />
                      )}
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground" aria-hidden="true">
                          ↔
                        </div>
                        <div className="min-w-0 text-left">
                          <p className="text-sm font-medium">{row.note || "Transfer"}</p>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                            <time className="text-[10px] text-muted-foreground" dateTime={new Date(row.loggedAt).toISOString()}>
                              {new Date(row.loggedAt).toLocaleDateString()}
                            </time>
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              {accountMap.has(row.sourceId) ? (
                                <AccountBadge account={accountMap.get(row.sourceId)!} size="xs" />
                              ) : (
                                <span className="text-[10px] text-muted-foreground/60">{row.fromName}</span>
                              )}
                              <span className="text-[10px] text-muted-foreground/60" aria-hidden="true">→</span>
                              {accountMap.has(row.targetId) ? (
                                <AccountBadge account={accountMap.get(row.targetId)!} size="xs" />
                              ) : (
                                <span className="text-[10px] text-muted-foreground/60">{row.toName}</span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                        {formatCurrency(row.amount, currency)}
                      </span>
                    </button>
                  </motion.li>
                )
              }
              const tx = row as Transaction
              const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined
              const catColor = cat?.color
              const inflow = tx.type === "income" || (tx.type === "transfer" && isInflow(tx.type, tx.transferDirection))

              return (
                <motion.li
                  key={tx.id}
                  layout={animateList}
                  initial={animateList ? { opacity: 0, y: 16, scale: 0.96 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
                  transition={{ type: "spring", stiffness: 400, damping: 22, mass: 0.85, delay: staggerDelay }}
                >
                  <button
                    onClick={() => setSelected(tx)}
                    className="relative flex w-full items-center justify-between overflow-hidden rounded-xl px-3 py-2.5 transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:bg-secondary/50 active:scale-[0.97]"
                  >
                    {highlightedIds.has(tx.id) && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ opacity: 0.24 }}
                        animate={{ opacity: 0 }}
                        transition={{ duration: 0.9, ease: "easeOut" }}
                        className={cn(
                          "pointer-events-none absolute inset-0 rounded-xl",
                          tx.type === "transfer" ? "bg-accent-color" : inflow ? "bg-success" : "bg-destructive"
                        )}
                      />
                    )}
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-full",
                          !catColor && (
                            tx.type === "transfer" ? "bg-muted text-muted-foreground"
                              : inflow ? "bg-success/10 text-success"
                              : "bg-destructive/10 text-destructive"
                          )
                        )}
                        style={catColor ? { backgroundColor: `${catColor}20`, color: catColor } : undefined}
                        aria-hidden="true"
                      >
                        {cat?.icon && hasPhosphorIcon(cat.icon) ? (
                          <PhosphorIcon name={cat.icon} className="h-4 w-4" />
                        ) : (
                          tx.type === "transfer" ? "↔" : inflow ? "↑" : "↓"
                        )}
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-medium">{tx.note || "Untitled"}</p>
                        <div className="flex items-center gap-1.5">
                          <time className="text-[10px] text-muted-foreground" dateTime={new Date(tx.loggedAt).toISOString()}>
                            {new Date(tx.loggedAt).toLocaleDateString()}
                          </time>
                          {tx.accountId && accountMap.has(tx.accountId) && (
                            <AccountBadge account={accountMap.get(tx.accountId)!} size="xs" />
                          )}

                        </div>
                      </div>
                    </div>
                    <span className={cn(
                      "shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums",
                      inflow ? "text-success" : "text-destructive"
                    )}>
                      {formatCurrency(inflow ? tx.amount : -tx.amount, currency, { signed: inflow })}
                    </span>
                  </button>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      </div>

      <TransactionDetail
        transaction={liveSelected}
        open={selected !== null}
        onOpenChange={(v) => { if (!v) setSelected(null) }}
        onUpdate={update}
        onDelete={remove}
        categories={categories}
        accounts={accounts}
      />

      <TransferDetail
        transfer={liveSelectedTransfer}
        open={selectedTransfer !== null}
        onOpenChange={(v) => { if (!v) setSelectedTransfer(null) }}
        onUpdate={handleUpdateTransfer}
        onDelete={handleDeleteTransfer}
        accounts={accounts}
      />
    </>
  )
}
