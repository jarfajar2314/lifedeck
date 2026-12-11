"use client"

import { useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { useAccounts } from "@/hooks/use-db"
import { useSpaces } from "@/hooks/use-spaces"
import { OfflineIndicator } from "@/components/offline-indicator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus, X, Check, Wallet, Loader2 } from "lucide-react"
import { capitalize } from "@/lib/utils"
import { AccountCardDeck } from "@/components/account-card-deck"
import { AccountCardPicker } from "@/components/account-card-picker"
import { IconBrowser } from "@/components/icon-browser"
import { PhosphorIcon } from "@/components/phosphor-icon"
import { AppHeader } from "@/components/app-header"
import { UserMenu } from "@/components/user-menu"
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
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAdd(!showAdd)}
              className="text-muted-foreground"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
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
