"use client"

import { useState, useMemo } from "react"
import { useAuth } from "@/components/auth-provider"
import { useTransactions, useAccounts, useCategories } from "@/hooks/use-db"
import { useSpaces } from "@/hooks/use-spaces"
import { OfflineIndicator } from "@/components/offline-indicator"
import { Loader2 } from "lucide-react"
import { AppHeader } from "@/components/app-header"
import { UserMenu } from "@/components/user-menu"
import { MonthFilter } from "@/components/month-filter"
import { PeriodToggle } from "@/components/reports/period-toggle"
import { SummaryCards } from "@/components/reports/summary-cards"
import { SpendingBarChart } from "@/components/reports/spending-bar-chart"
import { CategoryBreakdown } from "@/components/reports/category-breakdown"
import { AccountSummary } from "@/components/reports/account-summary"
import { type DateRange, getPresetRange } from "@/lib/date-filter"
import {
  groupByMonth,
  groupByWeek,
  groupByCategory,
  groupByAccount,
  computeSummary,
} from "@/lib/report-utils"

export default function ReportsPage() {
  const { user, isPending } = useAuth()
  const { spaces, currentId, setCurrentId, createSpace, joinSpace, regenerateInviteCode } =
    useSpaces(user?.id)

  const [period, setPeriod] = useState<"month" | "week">("month")
  const [dateRange, setDateRange] = useState<DateRange>(() => getPresetRange("this-month"))
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const { items: transactions, loading: txLoading } = useTransactions(currentId)
  const { items: accounts } = useAccounts(currentId)
  const { items: categories } = useCategories(currentId)

  const periodTransactions = useMemo(() => {
    if (!dateRange) return transactions
    const from = dateRange.from.getTime()
    const to = dateRange.to.getTime()
    return transactions.filter((t) => {
      const ts = new Date(t.loggedAt).getTime()
      return ts >= from && ts <= to
    })
  }, [transactions, dateRange])

  // Computation
  const barData = useMemo(() => {
    return period === "month"
      ? groupByMonth(transactions, 6)
      : groupByWeek(transactions, 8)
  }, [transactions, period])

  const catData = useMemo(() => {
    return groupByCategory(periodTransactions, categories)
  }, [periodTransactions, categories])

  const accountData = useMemo(() => {
    return groupByAccount(periodTransactions, accounts)
  }, [periodTransactions, accounts])

  const summary = useMemo(() => {
    return computeSummary(periodTransactions, categories)
  }, [periodTransactions, categories])

  if (isPending || txLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <p className="text-muted-foreground">Sign in to view reports.</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col pb-24">
      <OfflineIndicator />

      <AppHeader
        spaces={spaces}
        currentId={currentId}
        onSwitch={setCurrentId}
        onCreateSpace={createSpace}
        onJoinSpace={joinSpace}
        onRegenerateCode={regenerateInviteCode}
        userName={user?.name}
        onOpenUserMenu={() => setUserMenuOpen(true)}
        showBack
      />

      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold">Reports & Analytics</h1>
            <PeriodToggle value={period} onValueChange={setPeriod} />
          </div>
          <MonthFilter range={dateRange} onChange={setDateRange} className="w-full" />
        </div>

        <SummaryCards summary={summary} />

        <SpendingBarChart
          data={barData}
          title={period === "month" ? "Monthly Trends" : "Weekly Trends"}
        />

        <CategoryBreakdown data={catData} />

        <AccountSummary data={accountData} accounts={accounts} />
      </main>

      <UserMenu open={userMenuOpen} onOpenChange={setUserMenuOpen} currentSpaceId={currentId} />
    </div>
  )
}
