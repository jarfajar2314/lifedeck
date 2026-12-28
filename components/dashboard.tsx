"use client"

import { useCallback, useState, useMemo } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { AppHeader } from "@/components/app-header"
import { DashboardSummary } from "@/components/dashboard-summary"
import { AccountCardDeck } from "@/components/account-card-deck"
import { TransactionList } from "@/components/transaction-list"
import { NoteList } from "@/components/note-list"
import { CommandBar } from "@/components/command-bar"
import { ExpenseKeypad } from "@/components/expense-keypad"
import { UserMenu } from "@/components/user-menu"
import { AccountDetail } from "@/components/account-detail"
import { OfflineIndicator } from "@/components/offline-indicator"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/components/auth-provider"
import { useTransactions, useTasks, useNotes, useAccounts, useCategories, useCategoryKeywords } from "@/hooks/use-db"
import { useSpaces } from "@/hooks/use-spaces"
import { useRealtime } from "@/hooks/use-realtime"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency } from "@/lib/currency"
import { haptics } from "@/lib/haptics"
import { Skeleton } from "@/components/ui/skeleton"
import { Wallet, CreditCard, StickyNote, Plus, ArrowUpRight, Layers, ArrowUpDown } from "lucide-react"
import { toast } from "sonner"
import { uid } from "@/lib/uid"
import * as store from "@/lib/data-store"
import { matchCategory } from "@/lib/categories"
import type { Account } from "@/lib/db"

export function Dashboard() {
  const { user } = useAuth()
  const currency = useCurrency()
  const { spaces, currentId, setCurrentId, createSpace, joinSpace, regenerateInviteCode, members } = useSpaces(user?.id)
  const [keypadOpen, setKeypadOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)

  useRealtime(currentId)

  const { items: accounts, loading: accountsLoading } = useAccounts(currentId)
  const { items: categories } = useCategories(currentId)
  const categoryKeywords = useCategoryKeywords(currentId)
  const keywordMap = useMemo(() => {
    const m = new Map<string, string>()
    for (const kw of categoryKeywords) m.set(kw.keyword.toLowerCase(), kw.categoryId)
    return m
  }, [categoryKeywords])
  const { items: transactions, loading: txLoading, add: addTransaction, addTransfer } = useTransactions(currentId)
  const { add: addTask } = useTasks(currentId)
  const { add: addNote } = useNotes(currentId)

  const resolveAccount = useCallback((name: string) => {
    return accounts.find((a) => a.name.toLowerCase() === name.toLowerCase())
  }, [accounts])

  const resolveCategory = useCallback((name: string) => {
    return categories.find((c) => c.name.toLowerCase() === name.toLowerCase())
  }, [categories])

  const handleExpense = useCallback(async (amount: number, note?: string, account?: string, category?: string) => {
    const currentMember = members.find((m) => m.spaceId === currentId && m.userId === user?.id)
    const creatorName = currentMember?.displayName || user?.name || undefined
    const categoryId = category ? resolveCategory(category)?.id : (note ? matchCategory(note, keywordMap) : undefined)
    if (account) {
      const match = resolveAccount(account)
      if (match) {
        try {
          await addTransaction({ spaceId: currentId, amount, type: "expense", note, categoryId, accountId: match.id, loggedAt: new Date(), createdBy: user?.id, creatorName })
          haptics.success()
          toast(`Expense: ${formatCurrency(-amount, currency)} @${match.name}`)
        } catch {}
        return
      }
      toast(`Account "${account}" not found`, {
        action: {
          label: "Create & Retry",
          onClick: async () => {
            const newId = uid()
            try {
              await store.persist("accounts", "add", { id: newId, spaceId: currentId, name: account, createdAt: new Date().toISOString() })
              store.invalidate(["accounts"])
            } catch {
              toast.error("Couldn't create account. Please try again.")
              return
            }
            try {
              await addTransaction({ spaceId: currentId, amount, type: "expense", note, categoryId, accountId: newId, loggedAt: new Date(), createdBy: user?.id, creatorName })
              haptics.success()
              toast(`Expense: ${formatCurrency(-amount, currency)} @${account}`)
            } catch {}
          },
        },
      })
      return
    }
    const targetId = currentMember?.defaultAccountId
    try {
      if (targetId) {
        await addTransaction({ spaceId: currentId, amount, type: "expense", note, categoryId, accountId: targetId, loggedAt: new Date(), createdBy: user?.id, creatorName })
      } else {
        await addTransaction({ spaceId: currentId, amount, type: "expense", note, categoryId, loggedAt: new Date(), createdBy: user?.id, creatorName })
      }
      haptics.success()
      toast(`Expense: ${formatCurrency(-amount, currency)}${targetId ? ` @${accounts.find(a => a.id === targetId)?.name ?? ""}` : ""}`)
    } catch {}
  }, [currentId, user?.id, user?.name, currency, resolveAccount, resolveCategory, addTransaction, members, accounts, keywordMap])

  const handleIncome = useCallback(async (amount: number, note?: string, account?: string, category?: string) => {
    const currentMember = members.find((m) => m.spaceId === currentId && m.userId === user?.id)
    const creatorName = currentMember?.displayName || user?.name || undefined
    const categoryId = category ? resolveCategory(category)?.id : (note ? matchCategory(note, keywordMap) : undefined)
    if (account) {
      const match = resolveAccount(account)
      if (match) {
        try {
          await addTransaction({ spaceId: currentId, amount, type: "income", note, categoryId, accountId: match.id, loggedAt: new Date(), createdBy: user?.id, creatorName })
          haptics.success()
          toast(`Income: ${formatCurrency(amount, currency, { signed: true })} @${match.name}`)
        } catch {}
        return
      }
      toast(`Account "${account}" not found`, {
        action: {
          label: "Create & Retry",
          onClick: async () => {
            const newId = uid()
            try {
              await store.persist("accounts", "add", { id: newId, spaceId: currentId, name: account, createdAt: new Date().toISOString() })
              store.invalidate(["accounts"])
            } catch {
              toast.error("Couldn't create account. Please try again.")
              return
            }
            try {
              await addTransaction({ spaceId: currentId, amount, type: "income", note, categoryId, accountId: newId, loggedAt: new Date(), createdBy: user?.id, creatorName })
              haptics.success()
              toast(`Income: ${formatCurrency(amount, currency, { signed: true })} @${account}`)
            } catch {}
          },
        },
      })
      return
    }
    const targetId = currentMember?.defaultAccountId
    try {
      if (targetId) {
        await addTransaction({ spaceId: currentId, amount, type: "income", note, categoryId, accountId: targetId, loggedAt: new Date(), createdBy: user?.id, creatorName })
      } else {
        await addTransaction({ spaceId: currentId, amount, type: "income", note, categoryId, loggedAt: new Date(), createdBy: user?.id, creatorName })
      }
      haptics.success()
      toast(`Income: ${formatCurrency(amount, currency, { signed: true })}${targetId ? ` @${accounts.find(a => a.id === targetId)?.name ?? ""}` : ""}`)
    } catch {}
  }, [currentId, user?.id, user?.name, currency, resolveAccount, resolveCategory, addTransaction, members, accounts, keywordMap])

  const handleTransfer = useCallback(async (amount: number, fromAccount: string, toAccount: string, note?: string) => {
    const currentMember = members.find((m) => m.spaceId === currentId && m.userId === user?.id)
    const creatorName = currentMember?.displayName || user?.name || undefined
    const from = resolveAccount(fromAccount)
    const to = resolveAccount(toAccount)
    if (!from) {
      toast(`Source account "${fromAccount}" not found`)
      return
    }
    if (!to) {
      toast(`Target account "${toAccount}" not found`)
      return
    }
    if (from.id === to.id) {
      toast.error("Source and target accounts must be different")
      return
    }
    try {
      await addTransfer({
        amount,
        fromAccountId: from.id,
        toAccountId: to.id,
        outNote: note || `Transfer to ${to.name}`,
        inNote: note || `Transfer from ${from.name}`,
        loggedAt: new Date(),
        createdBy: user?.id,
        creatorName,
      })
      haptics.success()
      toast(`Transfer: ${formatCurrency(amount, currency)} @${from.name} → @${to.name}`)
    } catch {}
  }, [currentId, user?.id, user?.name, members, currency, resolveAccount, addTransfer])

  const handleTask = useCallback((title: string) => {
    addTask({ spaceId: currentId, title, isCompleted: false, priority: "medium" })
    haptics.success()
    toast("Task added")
  }, [currentId, addTask])

  const handleNote = useCallback((content: string) => {
    addNote({ spaceId: currentId, content, tags: [], isPinned: false })
    haptics.success()
    toast("Note saved")
  }, [currentId, addNote])

  const handleKeypadExpense = useCallback(async (amount: number, accountId?: string, categoryId?: string, note?: string, txType?: "expense" | "income") => {
    const resolvedCategoryId = categoryId || (note ? matchCategory(note, keywordMap) : undefined)
    const t = txType || "expense"
    try {
      await addTransaction({ spaceId: currentId, amount, type: t, accountId, categoryId: resolvedCategoryId, note, loggedAt: new Date(), createdBy: user?.id })
      toast(`${t === "expense" ? "Expense" : "Income"}: ${formatCurrency(t === "expense" ? -amount : amount, currency, { signed: t === "income" })}`)
      setKeypadOpen(false)
    } catch {}
  }, [currentId, user?.id, currency, addTransaction, keywordMap])

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <p className="text-muted-foreground animate-pulse">Signing out...</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col pb-24">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg">
        Skip to main content
      </a>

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
        showReportsLink
      />

      <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0 }}
        >
          <DashboardSummary
            spaceId={currentId}
            accounts={accounts}
            transactions={transactions}
            loading={accountsLoading || txLoading}
          />
        </motion.div>

        <motion.section
          aria-labelledby="money-heading"
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.06 }}
        >
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle id="money-heading" className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4" aria-hidden="true" /> Transactions
              </CardTitle>
              <div className="flex items-center gap-1">
                <Link
                  href="/transactions"
                  className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/50"
                >
                  See All <ArrowUpRight className="h-3 w-3" />
                </Link>
                <motion.div
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.82 }}
                  transition={{ type: "spring", stiffness: 520, damping: 15 }}
                >
                  <Button
                    type="button"
                    variant="glass"
                    size="icon"
                    onClick={() => {
                      haptics.tap()
                      setKeypadOpen(true)
                    }}
                    className="border-accent-color/25 bg-accent-color/15 text-accent-color hover:bg-accent-color/25 active:scale-100"
                    aria-label="Add expense"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </motion.div>
              </div>
            </CardHeader>
            <CardContent>
              <TransactionList spaceId={currentId} limit={5} accounts={accounts} categories={categories} />
            </CardContent>
          </Card>
        </motion.section>

        {accounts.length > 0 || accountsLoading ? (
          <motion.section
            aria-labelledby="accounts-heading"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.12 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle id="accounts-heading" className="flex items-center gap-2 text-base">
                  <CreditCard className="h-4 w-4" aria-hidden="true" /> Accounts
                </CardTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setWalletOpen(true)}
                  className="text-muted-foreground"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  {accounts.length > 4 ? `+${accounts.length - 4} More` : "More"}
                </Button>
              </CardHeader>
              <CardContent>
                {accountsLoading ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {[0, 1].map((i) => (
                      <div key={i} className="flex min-h-24 flex-col justify-between gap-3 rounded-2xl glass-surface p-3.5">
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-5 w-5 rounded-full" />
                          <Skeleton className="h-3.5 w-20" />
                        </div>
                        <Skeleton className="h-5 w-24" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <AccountCardDeck
                    accounts={accounts}
                    variant="bento"
                    limit={4}
                    onSelect={setSelectedAccount}
                  />
                )}
              </CardContent>
            </Card>
          </motion.section>
        ) : null}

        <motion.section
          aria-labelledby="notes-heading"
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.18 }}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle id="notes-heading" className="flex items-center gap-2 text-base">
                <StickyNote className="h-4 w-4" aria-hidden="true" /> Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <NoteList spaceId={currentId} limit={5} />
            </CardContent>
          </Card>
        </motion.section>
      </main>

      <CommandBar
        onExpense={(amount, note, account, category) => handleExpense(amount, note, account, category)}
        onIncome={(amount, note, account, category) => handleIncome(amount, note, account, category)}
        onTransfer={(amount, fromAccount, toAccount, note) => handleTransfer(amount, fromAccount, toAccount, note)}
        onTask={(title) => handleTask(title)}
        onNote={(content) => handleNote(content)}
        accounts={accounts}
        spaceId={currentId}
      />

      <Drawer open={keypadOpen} onOpenChange={setKeypadOpen}>
        <DrawerContent
          aria-label="Expense keypad"
          className="data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-env(safe-area-inset-top))] ease-[cubic-bezier(0.34,1.22,0.64,1)]"
        >
          <ExpenseKeypad onAmount={handleKeypadExpense} onClose={() => setKeypadOpen(false)} accounts={accounts} categories={categories} keywordMap={keywordMap} />
        </DrawerContent>
      </Drawer>

      <Drawer open={walletOpen} onOpenChange={setWalletOpen}>
        <DrawerContent aria-label="Accounts wallet">
          <DrawerHeader>
            <DrawerTitle>Accounts</DrawerTitle>
            <DrawerDescription>
              {accounts.length} {accounts.length === 1 ? "account" : "accounts"} in this space. Tap a card to expand.
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6 pt-2">
            <AccountCardDeck
              accounts={accounts}
              variant="stack"
              onSelect={(acc) => {
                setWalletOpen(false)
                setSelectedAccount(acc)
              }}
            />
            <div className="flex gap-2">
              {accounts.length > 1 && (
                <Link
                  href="/settings/space/accounts?reorder=1"
                  onClick={() => setWalletOpen(false)}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl glass-surface text-sm font-medium text-foreground transition-colors hover:bg-foreground/[0.06]"
                >
                  <ArrowUpDown className="h-4 w-4" aria-hidden="true" /> Reorder
                </Link>
              )}
              <Link
                href="/settings/space/accounts"
                onClick={() => setWalletOpen(false)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl glass-surface text-sm font-medium text-foreground transition-colors hover:bg-foreground/[0.06]"
              >
                Manage Accounts <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <AccountDetail
        account={selectedAccount}
        open={selectedAccount !== null}
        onOpenChange={(v) => { if (!v) setSelectedAccount(null) }}
        accounts={accounts}
        spaceId={currentId}
      />

      <UserMenu open={userMenuOpen} onOpenChange={setUserMenuOpen} currentSpaceId={currentId} />
    </div>
  )
}
