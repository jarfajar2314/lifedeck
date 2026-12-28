"use client"

import { useEffect, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { toast } from "sonner"
import { type Transaction, type Account, type Category } from "@/lib/db"
import { CheckIcon, PencilIcon, Trash2Icon, XIcon } from "lucide-react"
import { CategoryBadge } from "@/components/category-badge"
import { AccountBadge, AccountIcon } from "@/components/account-badge"
import { PhosphorIcon, hasPhosphorIcon } from "@/components/phosphor-icon"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency, getCurrencySymbol } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { isInflow } from "@/lib/transaction-math"

type TransactionDetailProps = {
  transaction: Transaction | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: (id: string, updates: Partial<Omit<Transaction, "id" | "spaceId" | "createdAt">>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  categories?: Category[]
  accounts?: Account[]
}

export function TransactionDetail({ transaction, open, onOpenChange, onUpdate, onDelete, categories, accounts }: TransactionDetailProps) {
  const currency = useCurrency()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [type, setType] = useState<"expense" | "income" | "transfer">("expense")
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")
  const [accountId, setAccountId] = useState<string>("")
  const [categoryId, setCategoryId] = useState<string>("")

  // Keep rendering the last-selected transaction while the sheet plays its
  // close animation — clearing this to null the instant `transaction` does
  // would unmount the Sheet mid-transition and cut the animation short.
  const [tx, setTx] = useState<Transaction | null>(null)
  useEffect(() => {
    if (transaction) setTx(transaction)
  }, [transaction])

  const typeLabel = tx ? (tx.type === "expense" ? "Expense" : tx.type === "income" ? "Income" : "Transfer") : ""

  function startEdit() {
    if (!tx) return
    setType(tx.type)
    setAmount(tx.amount.toString())
    setNote(tx.note ?? "")
    setAccountId(tx.accountId ?? "")
    setCategoryId(tx.categoryId ?? "")
    setEditing(true)
    setConfirmDelete(false)
  }

  async function handleSave() {
    if (!tx) return
    const parsed = Number.parseFloat(amount)
    if (Number.isNaN(parsed) || parsed <= 0) {
      toast("Amount must be a positive number")
      return
    }
    setSaving(true)
    try {
      await onUpdate(tx.id, {
        type,
        amount: parsed,
        note: note || undefined,
        accountId: accountId || undefined,
        categoryId: categoryId || undefined,
      })
      toast("Transaction updated")
      setEditing(false)
    } catch {
      // Error toast is shown by useTransactions
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!tx) return
    setDeleting(true)
    try {
      await onDelete(tx.id)
      toast("Transaction deleted")
      onOpenChange(false)
    } catch {
      // Error toast is shown by useTransactions
    } finally {
      setDeleting(false)
    }
  }

  const cat = tx?.categoryId ? categories?.find((c) => c.id === tx.categoryId) : undefined
  const catColor = cat?.color
  const inflow = !!tx && (tx.type === "income" || (tx.type === "transfer" && isInflow(tx.type, tx.transferDirection)))
  const indicatorClass = !catColor ? (
    tx?.type === "transfer" ? "bg-muted text-muted-foreground"
      : inflow ? "bg-success/10 text-success"
      : "bg-destructive/10 text-destructive"
  ) : ""
  const indicatorIcon = cat?.icon && hasPhosphorIcon(cat.icon)
    ? <PhosphorIcon name={cat.icon} className="h-5 w-5" />
    : (tx?.type === "transfer" ? "↔" : inflow ? "↑" : "↓")

  const loggedDate = new Date(tx?.loggedAt ?? 0)
  const formattedDate = loggedDate.toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })
  const formattedTime = loggedDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })

  return (
    <Sheet open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) { setEditing(false); setConfirmDelete(false) } }}>
      <SheetContent side="bottom" aria-label="Transaction detail">
        {tx && (
        <>
        <SheetHeader>
          <SheetTitle>{editing ? "Edit Transaction" : typeLabel}</SheetTitle>
          {!editing && <SheetDescription>View transaction details.</SheetDescription>}
        </SheetHeader>

        {editing ? (
          <div className="flex flex-col gap-4 p-4 pt-0">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-muted-foreground">Type</label>
              <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-muted-foreground">Amount ({getCurrencySymbol(currency).trim()})</label>
              <Input
                type="number"
                min="0"
                step="100"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-muted-foreground">Account</label>
              <Select value={accountId} onValueChange={(v) => setAccountId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select account">
                    {(() => {
                      if (!accountId) return "None"
                      const selectedAcc = accounts?.find((a) => a.id === accountId)
                      if (!selectedAcc) return "Select account"
                      const color = selectedAcc.color || "#6B7280"
                      return (
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                            style={{ backgroundColor: `${color}20`, color }}
                            aria-hidden="true"
                          >
                            <AccountIcon icon={selectedAcc.icon} className="h-3.5 w-3.5" />
                          </span>
                          {selectedAcc.name}
                        </span>
                      )
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="" label="None">None</SelectItem>
                  {accounts?.map((acc) => {
                    const color = acc.color || "#6B7280"
                    return (
                      <SelectItem key={acc.id} value={acc.id} label={acc.name}>
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                            style={{ backgroundColor: `${color}20`, color }}
                            aria-hidden="true"
                          >
                            <AccountIcon icon={acc.icon} className="h-3.5 w-3.5" />
                          </span>
                          {acc.name}
                        </span>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-muted-foreground">Category</label>
              <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category">
                    {(() => {
                      if (!categoryId) return "None"
                      const selectedCat = categories?.find((c) => c.id === categoryId)
                      if (!selectedCat) return "Select category"
                      return (
                        <span className="flex items-center gap-2">
                          {selectedCat.color && (
                            <span
                              className="h-2 w-2 rounded-full inline-block shrink-0"
                              style={{ backgroundColor: selectedCat.color }}
                            />
                          )}
                          {selectedCat.name}
                        </span>
                      )
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="" label="None">None</SelectItem>
                  {categories?.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id} label={cat.name}>
                      <span className="flex items-center gap-2">
                        {cat.color && <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: cat.color }} />}
                        {cat.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-muted-foreground">Note</label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What was this for?"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setEditing(false)} disabled={saving}>
                <XIcon /> Cancel
              </Button>
              <Button className="flex-1" onClick={handleSave} disabled={saving}>
                <CheckIcon /> {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        ) : confirmDelete ? (
          <div className="flex flex-col gap-4 p-4 pt-0">
            <p className="text-sm">
              Delete this <strong>{typeLabel.toLowerCase()}</strong> of <strong>{formatCurrency(tx.amount, currency)}</strong>?
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmDelete(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="destructive" className="flex-1" onClick={handleDelete} disabled={deleting}>
                <Trash2Icon /> {deleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 p-4 pt-0">
            <div className="flex flex-col items-center gap-2 py-4">
              <div
                className={cn("flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold", indicatorClass)}
                style={catColor ? { backgroundColor: `${catColor}20`, color: catColor } : undefined}
                aria-hidden="true"
              >
                {indicatorIcon}
              </div>
              <span className={cn("text-2xl font-bold tabular-nums", inflow ? "text-success" : "text-destructive")}>
                {formatCurrency(inflow ? tx.amount : -tx.amount, currency, { signed: inflow })}
              </span>
            </div>
            {tx.note && (
              <div className="text-center text-sm text-muted-foreground">{tx.note}</div>
            )}
            <div className="flex items-center justify-center gap-2">
              {tx.accountId && accounts?.find((a) => a.id === tx.accountId) && (
                <AccountBadge account={accounts.find((a) => a.id === tx.accountId)!} size="md" />
              )}
              {tx.categoryId && categories?.find((c) => c.id === tx.categoryId) && (
                <CategoryBadge category={categories.find((c) => c.id === tx.categoryId)!} size="md" />
              )}
            </div>
            <div className="flex flex-col items-center gap-0.5 text-xs text-muted-foreground">
              <time dateTime={new Date(tx.loggedAt).toISOString()}>
                {formattedDate}
              </time>
              <span className="text-muted-foreground/60">{formattedTime}</span>
              {tx.createdBy && (
                <span className="text-muted-foreground/40">Created by {tx.creatorName || tx.createdBy}</span>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="destructive" className="flex-1" onClick={() => setConfirmDelete(true)}>
                <Trash2Icon /> Delete
              </Button>
              <Button variant="default" className="flex-1" onClick={startEdit}>
                <PencilIcon /> Edit
              </Button>
            </div>
          </div>
        )}
        </>
        )}
      </SheetContent>
    </Sheet>
  )
}
