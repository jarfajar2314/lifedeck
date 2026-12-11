"use client"

import { Suspense, useState } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { useAccounts, useCategories } from "@/hooks/use-db"
import { useSpaces } from "@/hooks/use-spaces"
import { TransactionList } from "@/components/transaction-list"
import { MonthFilter } from "@/components/month-filter"
import { OfflineIndicator } from "@/components/offline-indicator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Receipt, SlidersHorizontal, Loader2, BarChart2, X, Check } from "lucide-react"
import { AppHeader } from "@/components/app-header"
import { UserMenu } from "@/components/user-menu"
import { AccountBadge } from "@/components/account-badge"
import { CategoryBadge } from "@/components/category-badge"
import { cn } from "@/lib/utils"
import { type DateRange, getPresetRange, matchingPreset, encodeRange, decodeRange, formatRangeLabel } from "@/lib/date-filter"

function filterPillClass(active: boolean) {
  return cn(
    "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-[transform,background-color,color,border-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.96] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "border-accent-color/45 bg-accent-color/15 text-accent-color shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]"
      : "border-border/60 bg-secondary/50 text-foreground/85 hover:bg-secondary/90 hover:text-foreground"
  )
}

function parseRangeFromParams(sp: URLSearchParams): DateRange {
  if (sp.get("range") === "all") return null
  const from = sp.get("from")
  const to = sp.get("to")
  if (from && to) {
    const decoded = decodeRange(from, to)
    if (decoded) return decoded
  }
  return getPresetRange("this-month")
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center" role="status">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <TransactionsPageContent />
    </Suspense>
  )
}

function TransactionsPageContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { user, isPending } = useAuth()
  const { spaces, currentId, setCurrentId, createSpace, joinSpace, regenerateInviteCode } = useSpaces(user?.id)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)

  const { items: accounts } = useAccounts(currentId)
  const { items: categories } = useCategories(currentId)

  const accountFilter = searchParams.get("account") ?? ""
  const categoryFilter = searchParams.get("category") ?? ""
  const dateRange = parseRangeFromParams(searchParams)

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, { scroll: false })
  }

  function updateRange(range: DateRange) {
    if (range === null) {
      updateParams({ range: "all", from: null, to: null })
    } else {
      const enc = encodeRange(range)
      updateParams({ range: null, from: enc.from ?? null, to: enc.to ?? null })
    }
  }

  const isDefaultRange = matchingPreset(dateRange) === "this-month" && !searchParams.get("range") && !searchParams.get("from")
  const selectedAccount = accounts.find((a) => a.id === accountFilter)
  const selectedCategory = categories.find((c) => c.id === categoryFilter)
  const extraFilterCount = (accountFilter ? 1 : 0) + (categoryFilter ? 1 : 0)
  const activeChips = [
    !isDefaultRange && { key: "date", label: formatRangeLabel(dateRange), onRemove: () => updateParams({ range: null, from: null, to: null }) },
    selectedAccount && { key: "account", label: selectedAccount.name, onRemove: () => updateParams({ account: null }) },
    selectedCategory && { key: "category", label: selectedCategory.name, onRemove: () => updateParams({ category: null }) },
  ].filter((c): c is { key: string; label: string; onRemove: () => void } => Boolean(c))

  if (isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <p className="text-muted-foreground">Sign in to view transactions.</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col pb-24">
      <OfflineIndicator />

      <div className="sticky top-0 z-30">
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
          sticky={false}
        />

        <div className="pointer-events-none bg-gradient-to-b from-background/45 via-background/20 to-transparent px-4 pb-2 pt-0.5">
          <div className="pointer-events-auto mx-auto flex max-w-2xl flex-col gap-2">
            <div className="flex items-center gap-2">
              <MonthFilter range={dateRange} onChange={updateRange} className="flex-1 min-w-0" />

              <Button
                type="button"
                variant={extraFilterCount > 0 ? "default" : "glass"}
                size="lg"
                onClick={() => setFilterOpen(true)}
                className="shrink-0 gap-1.5 px-3.5"
                aria-label="Filter transactions"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Filter</span>
                {extraFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-background/20 px-1.5 text-[11px] font-bold tabular-nums">
                    {extraFilterCount}
                  </span>
                )}
              </Button>
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((chip) => (
                  <Badge key={chip.key} variant="secondary" className="h-6 gap-1 pr-1 text-[11px]">
                    {chip.label}
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-foreground/10"
                      aria-label={`Remove ${chip.label} filter`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {activeChips.length > 1 && (
                  <button
                    onClick={() => router.replace(pathname, { scroll: false })}
                    className="h-6 rounded-full px-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Clear all
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4" aria-hidden="true" /> All Transactions
            </CardTitle>
            <Link
              href="/reports"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <BarChart2 className="h-3.5 w-3.5" />
              Reports
            </Link>
          </CardHeader>
          <CardContent>
            <TransactionList
              spaceId={currentId}
              accounts={accounts}
              categories={categories}
              accountFilter={accountFilter || undefined}
              categoryFilter={categoryFilter || undefined}
              dateRange={dateRange}
              groupByDate
            />
          </CardContent>
        </Card>
      </main>

      <Drawer open={filterOpen} onOpenChange={setFilterOpen}>
        <DrawerContent aria-label="Filter transactions">
          <DrawerHeader>
            <DrawerTitle>Filter Transactions</DrawerTitle>
            <DrawerDescription>Narrow down by account or category.</DrawerDescription>
          </DrawerHeader>
          <div className="flex max-h-[65dvh] flex-col gap-5 overflow-y-auto px-4 pt-3 pb-2">
            <section className="flex flex-col gap-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Account</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Filter by account">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!accountFilter}
                  onClick={() => updateParams({ account: null })}
                  className={filterPillClass(!accountFilter)}
                >
                  <span>All accounts</span>
                  {!accountFilter && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
                {accounts.map((a) => {
                  const isActive = accountFilter === a.id
                  return (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => updateParams({ account: isActive ? null : a.id })}
                      className={filterPillClass(isActive)}
                    >
                      <AccountBadge account={a} size="sm" />
                      <span>{a.name}</span>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            </section>

            <section className="flex flex-col gap-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Category</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Filter by category">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!categoryFilter}
                  onClick={() => updateParams({ category: null })}
                  className={filterPillClass(!categoryFilter)}
                >
                  <span>All categories</span>
                  {!categoryFilter && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
                {categories.map((c) => {
                  const isActive = categoryFilter === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => updateParams({ category: isActive ? null : c.id })}
                      className={filterPillClass(isActive)}
                    >
                      <CategoryBadge category={c} size="sm" />
                      <span>{c.name}</span>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            </section>
          </div>

          <div className="flex gap-2.5 border-t border-border/50 px-4 pt-3 pb-6">
            <Button
              type="button"
              variant="glass"
              size="lg"
              className="h-12 flex-1"
              disabled={extraFilterCount === 0}
              onClick={() => updateParams({ account: null, category: null })}
            >
              Reset
            </Button>
            <Button
              type="button"
              size="lg"
              className="h-12 flex-1"
              onClick={() => setFilterOpen(false)}
            >
              Done
            </Button>
          </div>
        </DrawerContent>
      </Drawer>

      <UserMenu open={userMenuOpen} onOpenChange={setUserMenuOpen} currentSpaceId={currentId} />
    </div>
  )
}
