"use client"

import { useEffect, useState } from "react"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { toast } from "sonner"
import { ArrowLeftRight, CheckIcon, PencilIcon, Trash2Icon, XIcon } from "lucide-react"
import { AccountBadge, AccountIcon } from "@/components/account-badge"
import { useCurrency } from "@/hooks/use-currency"
import { formatCurrency, getCurrencySymbol } from "@/lib/currency"
import type { Account } from "@/lib/db"

export type MergedTransfer = {
  isMerged: true
  id: string
  transferPairId: string
  sourceId: string
  targetId: string
  amount: number
  fromName: string
  toName: string
  note?: string
  rawNote?: string
  loggedAt: Date
  sourceTxId: string
  targetTxId: string
}

type TransferDetailProps = {
  transfer: MergedTransfer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: (
    pairId: string,
    sourceTxId: string,
    targetTxId: string,
    updates: { amount: number; sourceId: string; targetId: string; note?: string }
  ) => Promise<void>
  onDelete: (pairId: string, sourceTxId: string, targetTxId: string) => Promise<void>
  accounts: Account[]
}

function renderAccountOption(acc: Account) {
  const color = acc.color || "#6B7280"
  return (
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
  )
}

export function TransferDetail({
  transfer,
  open,
  onOpenChange,
  onUpdate,
  onDelete,
  accounts,
}: TransferDetailProps) {
  const currency = useCurrency()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [amount, setAmount] = useState("")
  const [sourceId, setSourceId] = useState("")
  const [targetId, setTargetId] = useState("")
  const [note, setNote] = useState("")

  // Keep rendering the last-selected transfer while the drawer plays its close animation.
  const [current, setCurrent] = useState<MergedTransfer | null>(null)
  useEffect(() => {
    if (transfer) setCurrent(transfer)
  }, [transfer])

  function startEdit() {
    if (!current) return
    setAmount(current.amount.toString())
    setSourceId(current.sourceId)
    setTargetId(current.targetId)
    setNote(current.rawNote ?? "")
    setEditing(true)
    setConfirmDelete(false)
  }

  async function handleSave() {
    if (!current) return
    const parsed = Number.parseFloat(amount)
    if (Number.isNaN(parsed) || parsed <= 0) {
      toast.error("Amount must be a positive number")
      return
    }
    if (!sourceId || !targetId) {
      toast.error("Please select both source and target accounts")
      return
    }
    if (sourceId === targetId) {
      toast.error("Source and target accounts must be different")
      return
    }
    setSaving(true)
    try {
      await onUpdate(current.transferPairId, current.sourceTxId, current.targetTxId, {
        amount: parsed,
        sourceId,
        targetId,
        note: note.trim() || undefined,
      })
      toast.success("Transfer updated")
      setEditing(false)
    } catch {
      // Error toast is shown by useTransactions
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!current) return
    setDeleting(true)
    try {
      await onDelete(current.transferPairId, current.sourceTxId, current.targetTxId)
      toast.success("Transfer deleted")
      setConfirmDelete(false)
      onOpenChange(false)
    } catch {
      // Error toast is shown by useTransactions
    } finally {
      setDeleting(false)
    }
  }

  const fromAccount = current ? accounts.find((a) => a.id === current.sourceId) : undefined
  const toAccount = current ? accounts.find((a) => a.id === current.targetId) : undefined

  return (
    <Drawer
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        if (!v) {
          setEditing(false)
          setConfirmDelete(false)
        }
      }}
    >
      <DrawerContent aria-label="Transfer detail">
        {current && (
          <>
            <DrawerHeader>
              <DrawerTitle>{editing ? "Edit Transfer" : "Transfer"}</DrawerTitle>
              <DrawerDescription>
                {editing ? "Update transfer details." : "Transfer between accounts."}
              </DrawerDescription>
            </DrawerHeader>

            {editing ? (
              <div className="flex flex-col gap-4 px-4 pb-6 pt-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">
                    Amount ({getCurrencySymbol(currency).trim()})
                  </label>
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
                  <label className="text-xs text-muted-foreground">From Account</label>
                  <Select value={sourceId} onValueChange={(v) => setSourceId(v ?? "")}>
                    <SelectTrigger className="w-full" aria-label="From account">
                      <SelectValue placeholder="Select source account">
                        {(() => {
                          const acc = accounts.find((a) => a.id === sourceId)
                          return acc ? renderAccountOption(acc) : "Select source account"
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id} label={acc.name}>
                          {renderAccountOption(acc)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">To Account</label>
                  <Select value={targetId} onValueChange={(v) => setTargetId(v ?? "")}>
                    <SelectTrigger className="w-full" aria-label="To account">
                      <SelectValue placeholder="Select target account">
                        {(() => {
                          const acc = accounts.find((a) => a.id === targetId)
                          return acc ? renderAccountOption(acc) : "Select target account"
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id} label={acc.name}>
                          {renderAccountOption(acc)}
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
                    placeholder="Note (optional)"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1 min-h-12"
                    onClick={() => setEditing(false)}
                    disabled={saving}
                  >
                    <XIcon /> Cancel
                  </Button>
                  <Button
                    className="flex-1 min-h-12"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    <CheckIcon /> {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
              </div>
            ) : confirmDelete ? (
              <div className="flex flex-col gap-4 px-4 pb-6 pt-2">
                <p className="text-sm">
                  Delete this transfer of <strong>{formatCurrency(current.amount, currency)}</strong> between{" "}
                  <strong>{current.fromName}</strong> and <strong>{current.toName}</strong>?
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 min-h-12"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1 min-h-12"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    <Trash2Icon /> {deleting ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 px-4 pb-6 pt-4">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  aria-hidden="true"
                >
                  <ArrowLeftRight className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold tabular-nums">
                  {formatCurrency(current.amount, currency)}
                </span>
                <div className="text-center text-sm font-medium">{current.note}</div>
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  {fromAccount ? (
                    <AccountBadge account={fromAccount} size="md" />
                  ) : (
                    <span>@{current.fromName}</span>
                  )}
                  <span aria-hidden="true">→</span>
                  {toAccount ? (
                    <AccountBadge account={toAccount} size="md" />
                  ) : (
                    <span>@{current.toName}</span>
                  )}
                </div>
                <div className="text-center text-xs text-muted-foreground">
                  <time dateTime={new Date(current.loggedAt).toISOString()}>
                    {new Date(current.loggedAt).toLocaleDateString("id-ID", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>
                </div>
                <div className="flex w-full gap-2 pt-2">
                  <Button
                    variant="destructive"
                    className="flex-1 min-h-12"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2Icon /> Delete
                  </Button>
                  <Button
                    variant="default"
                    className="flex-1 min-h-12"
                    onClick={startEdit}
                  >
                    <PencilIcon /> Edit
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
