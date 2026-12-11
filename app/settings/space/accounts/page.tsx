"use client"

import { useEffect, useState } from "react"
import { Reorder } from "framer-motion"
import { useAuth } from "@/components/auth-provider"
import { useAccounts } from "@/hooks/use-db"
import { useSpaces } from "@/hooks/use-spaces"
import { OfflineIndicator } from "@/components/offline-indicator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowUpDown, ChevronDown, ChevronUp, GripVertical, Plus, X, Check, Wallet, Loader2 } from "lucide-react"
import { capitalize } from "@/lib/utils"
import { AccountBadge } from "@/components/account-badge"
import { AccountCardDeck } from "@/components/account-card-deck"
import { AccountCardPicker } from "@/components/account-card-picker"
import { IconBrowser } from "@/components/icon-browser"
import { PhosphorIcon } from "@/components/phosphor-icon"
import { AppHeader } from "@/components/app-header"
import { UserMenu } from "@/components/user-menu"
import { setAccountOrder } from "@/lib/account-order"
import { toast } from "sonner"
import { uid } from "@/lib/uid"
import * as store from "@/lib/data-store"
import type { Account } from "@/lib/db"

const COLORS = ["#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#6366F1", "#14B8A6", "#06B6D4", "#F97316", "#6B7280", "#84CC16"]

export default function AccountsPage() {
  const { user, isPending } = useAuth()
  const { spaces, currentId, setCurrentId, createSpace, joinSpace, regenerateInviteCode } = useSpaces(user?.id)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  const { items: accounts } = useAccounts(currentId)

  const [showAdd, setShowAdd] = useState(false)
  const [addName, setAddName] = useState("")
  const [addIcon, setAddIcon] = useState("")
  const [addColor, setAddColor] = useState(COLORS[0])
  const [addCardDesign, setAddCardDesign] = useState("")
  const [editing, setEditing] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editIcon, setEditIcon] = useState("")
  const [editColor, setEditColor] = useState("")
  const [editCardDesign, setEditCardDesign] = useState("")
  const [editOriginalCardDesign, setEditOriginalCardDesign] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)
  const [iconBrowserFor, setIconBrowserFor] = useState<"add" | "edit" | null>(null)
  const [reordering, setReordering] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("reorder") === "1") setReordering(true)
    }
  }, [])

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
        <p className="text-muted-foreground">Sign in to manage accounts.</p>
      </div>
    )
  }

  async function handleAdd() {
    if (!addName.trim()) return
    const id = uid()
    const payload: Record<string, unknown> = {
      id,
      spaceId: currentId,
      name: addName.trim(),
      balance: 0,
      icon: addIcon || undefined,
      color: addColor,
      createdAt: new Date().toISOString(),
    }
    if (addCardDesign !== "") payload.cardDesign = addCardDesign
    await store.persist("accounts", "add", payload)
    store.invalidate(["accounts"])
    setAddName("")
    setAddIcon("")
    setAddCardDesign("")
    setShowAdd(false)
    toast(`Account "${addName.trim()}" created`)
  }

  function startEdit(acc: Account) {
    setEditing(acc.id)
    setEditName(acc.name)
    setEditIcon(acc.icon || "")
    setEditColor(acc.color || COLORS[0])
    const initialCard = acc.cardDesign || ""
    setEditCardDesign(initialCard)
    setEditOriginalCardDesign(initialCard)
  }

  async function handleSaveEdit(id: string) {
    if (!editName.trim()) return
    const payload: Record<string, unknown> = {
      name: editName.trim(),
      icon: editIcon || undefined,
      color: editColor || undefined,
    }
    if (editCardDesign !== editOriginalCardDesign) {
      payload.cardDesign = editCardDesign || null
    }
    await store.persist("accounts", "update", payload, id)
    store.invalidate(["accounts"])
    setEditing(null)
    toast("Account updated")
  }

  async function handleDelete(id: string, cascade: "delete" | "unlink") {
    const res = await fetch(`/api/accounts/${id}?cascade=${cascade}`, { method: "DELETE", credentials: "include" })
    if (!res.ok) { toast.error("Failed to delete account"); return }
    store.invalidate(["accounts", "transactions"])
    setDeleting(null)
    toast(`Account deleted${cascade === "delete" ? " with transactions" : ""}`)
  }

  const deletingAccount = deleting ? accounts.find((a) => a.id === deleting) : undefined
  const orderedIds = accounts.map((a) => a.id)

  function handleReorder(nextIds: string[]) {
    setAccountOrder(currentId, nextIds)
  }

  function moveAccount(from: number, to: number) {
    if (to < 0 || to >= orderedIds.length) return
    const next = [...orderedIds]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setAccountOrder(currentId, next)
  }

  function toggleReorder() {
    if (reordering) {
      setReordering(false)
      toast("Account order saved")
    } else {
      setShowAdd(false)
      setEditing(null)
      setDeleting(null)
      setReordering(true)
    }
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" aria-hidden="true" /> Accounts
            </CardTitle>
            <div className="flex items-center gap-1">
              {accounts.length > 1 && (
                <Button
                  type="button"
                  variant={reordering ? "default" : "ghost"}
                  size="sm"
                  onClick={toggleReorder}
                  className={!reordering ? "text-muted-foreground" : undefined}
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  {reordering ? "Done" : "Reorder"}
                </Button>
              )}
              {!reordering && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAdd(!showAdd)}
                  className="text-muted-foreground"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {showAdd && (
              <div className="mb-4 flex flex-col gap-3 rounded-xl border border-border p-4">
                <div className="flex items-center gap-2">
                  <Input value={addName} onChange={(e) => setAddName(capitalize(e.target.value))} placeholder="Account name" className="h-9 text-sm flex-1" autoFocus onKeyDown={(e) => { if (e.key === "Enter") handleAdd() }} />
                  <Button size="sm" onClick={handleAdd} disabled={!addName.trim()}><Check className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowAdd(false); setAddName(""); setAddIcon(""); setAddColor(COLORS[0]); setAddCardDesign("") }}><X className="h-3.5 w-3.5" /></Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setAddColor(c)}
                      className="h-7 w-7 rounded-full border-2 transition-transform"
                      style={{ backgroundColor: c, borderColor: addColor === c ? "var(--foreground)" : "transparent" }}
                    />
                  ))}
                </div>
                <AccountCardPicker
                  value={addCardDesign}
                  onChange={setAddCardDesign}
                  accountName={addName}
                />
                <button
                  type="button"
                  onClick={() => setIconBrowserFor("add")}
                  className="flex h-8 items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs text-muted-foreground hover:text-foreground transition-colors self-start"
                >
                  {addIcon ? (
                    <>
                      <PhosphorIcon name={addIcon} className="h-4 w-4 text-foreground" />
                      <span>{addIcon}</span>
                    </>
                  ) : (
                    <span>Choose icon...</span>
                  )}
                </button>
              </div>
            )}
            {editing && (
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Edit Account</p>
                <div className="flex items-center gap-2">
                  <Input value={editName} onChange={(e) => setEditName(capitalize(e.target.value))} className="h-9 text-sm flex-1" autoFocus onKeyDown={(e) => { if (e.key === "Enter") handleSaveEdit(editing) }} />
                  <Button type="button" variant="glass" size="icon-sm" onClick={() => handleSaveEdit(editing)} className="text-success" aria-label="Save account"><Check className="h-4 w-4" /></Button>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditing(null)} className="text-muted-foreground" aria-label="Cancel edit"><X className="h-4 w-4" /></Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setEditColor(c)}
                      className="h-6 w-6 rounded-full border-2 transition-transform"
                      style={{ backgroundColor: c, borderColor: editColor === c ? "var(--foreground)" : "transparent" }}
                    />
                  ))}
                </div>
                <AccountCardPicker
                  value={editCardDesign}
                  onChange={setEditCardDesign}
                  accountName={editName}
                />
                <button
                  type="button"
                  onClick={() => setIconBrowserFor("edit")}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs text-muted-foreground hover:text-foreground transition-colors self-start"
                >
                  {editIcon ? (
                    <>
                      <PhosphorIcon name={editIcon} className="h-3.5 w-3.5 text-foreground" />
                      <span>{editIcon}</span>
                    </>
                  ) : (
                    <span>Change icon...</span>
                  )}
                </button>
              </div>
            )}

            {deletingAccount && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
                <span className="text-sm text-foreground mr-auto">Delete &quot;{deletingAccount.name}&quot;?</span>
                <Button size="sm" variant="destructive" onClick={() => handleDelete(deletingAccount.id, "delete")}>Delete with transactions</Button>
                <Button size="sm" variant="outline" onClick={() => handleDelete(deletingAccount.id, "unlink")}>Unlink transactions</Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
              </div>
            )}

            {accounts.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No accounts yet</p>
            ) : reordering ? (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">
                  Drag or use arrows to set order. The top 4 accounts appear on your Dashboard.
                </p>
                <Reorder.Group
                  axis="y"
                  values={orderedIds}
                  onReorder={handleReorder}
                  className="flex flex-col gap-2"
                >
                  {accounts.map((acc, idx) => (
                    <Reorder.Item
                      key={acc.id}
                      value={acc.id}
                      className="flex items-center gap-2 rounded-2xl glass-surface px-3 py-2.5 cursor-grab active:cursor-grabbing select-none"
                    >
                      <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <AccountBadge account={acc} size="md" />
                      {idx < 4 && (
                        <span className="rounded-full bg-accent-color/15 px-2 py-0.5 text-[10px] font-medium text-accent-color">
                          Dashboard
                        </span>
                      )}
                      <div className="ml-auto flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation()
                            moveAccount(idx, idx - 1)
                          }}
                          aria-label={`Move ${acc.name} up`}
                        >
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === accounts.length - 1}
                          onClick={(e) => {
                            e.stopPropagation()
                            moveAccount(idx, idx + 1)
                          }}
                          aria-label={`Move ${acc.name} down`}
                        >
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </div>
            ) : (
              <AccountCardDeck
                accounts={accounts}
                variant="stack"
                onEdit={(acc) => { setDeleting(null); startEdit(acc) }}
                onDelete={(acc) => { setEditing(null); setDeleting(acc.id) }}
              />
            )}
          </CardContent>
        </Card>
      </main>

      {iconBrowserFor === "add" && (
        <IconBrowser value={addIcon} onChange={setAddIcon} onClose={() => setIconBrowserFor(null)} />
      )}
      {iconBrowserFor === "edit" && (
        <IconBrowser value={editIcon} onChange={setEditIcon} onClose={() => setIconBrowserFor(null)} />
      )}

      <UserMenu open={userMenuOpen} onOpenChange={setUserMenuOpen} currentSpaceId={currentId} />
    </div>
  )
}
