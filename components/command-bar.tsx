"use client"

import { useState, useRef, useMemo, useCallback } from "react"
import { parseCommand } from "@/lib/command-parser"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SendHorizonal, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency } from "@/lib/currency"
import type { Account } from "@/lib/db"
import { uid } from "@/lib/uid"
import * as store from "@/lib/data-store"

type CommandBarProps = {
  onExpense?: (amount: number, note?: string, account?: string, category?: string) => void
  onIncome?: (amount: number, note?: string, account?: string, category?: string) => void
  onTransfer?: (amount: number, fromAccount: string, toAccount: string, note?: string) => void
  onTask?: (title: string) => void
  onNote?: (content: string) => void
  accounts: Account[]
  spaceId: string
}

export function CommandBar({ onExpense, onIncome, onTransfer, onTask, onNote, accounts, spaceId }: CommandBarProps) {
  const currency = useCurrency()
  const [value, setValue] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const result = value ? parseCommand(value) : null
  const hint = result?.type ?? null

  const atMatch = useMemo(() => {
    const m = value.match(/@(\w*)$/)
    return m ? { full: m[0], partial: m[1] } : null
  }, [value])

  const suggestions = useMemo(() => {
    if (!atMatch) return []
    const partial = atMatch.partial.toLowerCase()
    return accounts.filter((a) => a.name.toLowerCase().includes(partial))
  }, [atMatch, accounts])

  const showPopover = atMatch !== null && !dismissed
  const safeIndex = suggestions.length > 0 ? Math.min(activeIndex, suggestions.length - 1) : 0

  const handleSuggestionClick = useCallback((accountName: string) => {
    if (!atMatch) return
    const before = value.slice(0, value.lastIndexOf(atMatch.full))
    setValue(before + "@" + accountName)
    setActiveIndex(0)
    setDismissed(false)
    inputRef.current?.focus()
  }, [value, atMatch])

  const handleCreateAccount = useCallback(async () => {
    if (!atMatch) return
    const name = atMatch.partial
    const newId = uid()
    await store.persist("accounts", "add", { id: newId, spaceId, name, createdAt: new Date().toISOString() })
    store.invalidate(["accounts"])
    handleSuggestionClick(name)
  }, [atMatch, handleSuggestionClick, spaceId])

  const handleSubmit = () => {
    if (!result) return

    switch (result.type) {
      case "expense":
        onExpense?.(result.amount, result.note, result.account, result.category)
        break
      case "income":
        onIncome?.(result.amount, result.note, result.account, result.category)
        break
      case "transfer":
        onTransfer?.(result.amount, result.fromAccount, result.toAccount, result.note)
        break
      case "task":
        onTask?.(result.title)
        break
      case "note":
        onNote?.(result.content)
        break
    }
    setValue("")
    setActiveIndex(0)
    setDismissed(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && showPopover) {
      e.preventDefault()
      setDismissed(true)
      return
    }
    if (e.key === "ArrowDown" && showPopover && suggestions.length > 0) {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % suggestions.length)
      return
    }
    if (e.key === "ArrowUp" && showPopover && suggestions.length > 0) {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length)
      return
    }
    if (e.key === "Tab" && showPopover && suggestions.length > 0) {
      e.preventDefault()
      handleSuggestionClick(suggestions[safeIndex].name)
      return
    }
    if (e.key === "Enter") {
      if (showPopover && atMatch && suggestions.length === 0 && atMatch.partial.length > 0) {
        e.preventDefault()
        handleCreateAccount()
        return
      }
      if (showPopover && atMatch && suggestions.length > 0) {
        const hasExactMatch = suggestions.some(
          (a) => a.name.toLowerCase() === atMatch.partial.toLowerCase()
        )
        if (!hasExactMatch) {
          e.preventDefault()
          handleSuggestionClick(suggestions[safeIndex].name)
          return
        }
      }
      handleSubmit()
    }
  }

  const hintColor = hint === "expense" ? "text-destructive"
    : hint === "income" ? "text-success"
    : hint === "transfer" ? "text-muted-foreground"
    : hint === "task" ? "text-accent-color"
    : hint === "note" ? "text-foreground"
    : ""

  return (
    <div
      className="pointer-events-none fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] [html[data-tabbar=open]_&]:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] left-0 right-0 z-50 px-3 pb-2 pt-2 transition-[bottom] duration-300"
      role="search"
      aria-label="Universal command bar"
    >
      <div className="pointer-events-auto mx-auto flex max-w-2xl flex-col gap-2">
        {showPopover && (
          <div className="overflow-hidden rounded-2xl glass-floating">
            {suggestions.length > 0 ? (
              <ul className="py-1" role="listbox" aria-label="Account suggestions">
                {suggestions.map((a, idx) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => handleSuggestionClick(a.name)}
                      className={cn(
                        "flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-secondary/60",
                        idx === safeIndex && "bg-secondary/60"
                      )}
                      role="option"
                      aria-selected={idx === safeIndex}
                    >
                      <span className="font-medium">@{a.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatCurrency(a.balance, currency)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : atMatch.partial.length > 0 ? (
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-sm text-muted-foreground">
                  No accounts match &apos;@{atMatch.partial}&apos;
                </span>
                <Button
                  type="button"
                  size="xs"
                  onClick={handleCreateAccount}
                >
                  <Plus className="h-3 w-3" />
                  Create &apos;{atMatch.partial}&apos;
                </Button>
              </div>
            ) : (
              <div className="px-3.5 py-2.5 text-sm text-muted-foreground">
                Type an account name...
              </div>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 rounded-full glass-floating p-1.5 pl-4">
          <div className="relative min-w-0 flex-1">
            <Input
              ref={inputRef}
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setActiveIndex(0)
                setDismissed(false)
              }}
              onKeyDown={handleKeyDown}
              placeholder="25k lunch @gopay · todo · note"
              className={cn(
                "h-11 border-0 bg-transparent px-0 text-base shadow-none focus-visible:border-0 focus-visible:ring-0",
                hint ? "pr-20" : "pr-2"
              )}
              aria-label="Type a command: expense, income, transfer, task, or note"
              aria-describedby="command-hint"
              autoComplete="off"
            />
            {hint && (
              <span
                id="command-hint"
                role="status"
                aria-live="polite"
                className={cn(
                  "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium uppercase tracking-wider",
                  hintColor
                )}
              >
                {hint}
              </span>
            )}
          </div>
          <Button
            type="button"
            size="icon"
            onClick={handleSubmit}
            className="shrink-0"
            aria-label="Submit command"
          >
            <SendHorizonal className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
