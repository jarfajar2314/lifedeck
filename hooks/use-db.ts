"use client"

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react"
import { toast } from "sonner"
import type { Transaction, Task, Note, Category, CategoryKeyword, Account, Profile, SpaceMember } from "@/lib/db"
import { uid } from "@/lib/uid"
import * as store from "@/lib/data-store"
import { getTransactionSign } from "@/lib/transaction-math"
import {
  getAccountOrder,
  getServerAccountOrder,
  sortAccountsByOrder,
  subscribeAccountOrder,
} from "@/lib/account-order"

function useTable<T>(table: string, spaceId?: string) {
  useEffect(() => {
    if (!spaceId) return
    store.ensureLoaded<T>(table, spaceId)
  }, [table, spaceId])

  const subscribeFn = useCallback(
    (cb: () => void) => store.subscribe(table, spaceId, cb),
    [table, spaceId]
  )

  return useSyncExternalStore(
    subscribeFn,
    () => store.getSnapshot<T>(table, spaceId),
    () => store.getServerSnapshot<T>()
  )
}

const GENERIC_SAVE_ERROR = "Couldn't save. Please try again."
const GENERIC_DELETE_ERROR = "Couldn't delete. Please try again."

export function useTransactions(spaceId: string) {
  const { items, loading, error } = useTable<Transaction>("transactions", spaceId)

  const add = useCallback(async (tx: Omit<Transaction, "id" | "createdAt">) => {
    const id = uid()
    const record = { ...tx, id, createdAt: new Date().toISOString() } as unknown as Transaction
    const sign = getTransactionSign(tx.type, tx.transferDirection)
    const amount = Number(tx.amount) || 0
    const deltas = tx.accountId && amount > 0 && sign !== 0
      ? [{ accountId: tx.accountId, delta: amount * sign }]
      : []
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimistic<Transaction>("transactions", spaceId, "add", (items) => ({
        items: [...items, record],
        record: record as unknown as Record<string, unknown>,
      }))
      store.invalidate(["accounts"], spaceId)
    } catch {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_SAVE_ERROR)
      throw new Error("add failed")
    }
    return id
  }, [spaceId])

  const update = useCallback(async (id: string, updates: Partial<Omit<Transaction, "id" | "spaceId" | "createdAt">>) => {
    const existing = store.getSnapshot<Transaction>("transactions", spaceId).items.find((i) => i.id === id)
    const deltas: Array<{ accountId?: string | null; delta: number }> = []
    if (existing) {
      const oldAmount = Number(existing.amount) || 0
      const oldSign = getTransactionSign(existing.type, existing.transferDirection)
      if (existing.accountId && oldAmount > 0 && oldSign !== 0) {
        deltas.push({ accountId: existing.accountId, delta: -(oldAmount * oldSign) })
      }
      const newAccountId = "accountId" in updates ? updates.accountId : existing.accountId
      const newAmount = "amount" in updates ? (Number(updates.amount) || 0) : oldAmount
      const newType = "type" in updates && updates.type ? updates.type : existing.type
      const newDir = "transferDirection" in updates ? updates.transferDirection : existing.transferDirection
      const newSign = getTransactionSign(newType, newDir)
      if (newAccountId && newAmount > 0 && newSign !== 0) {
        deltas.push({ accountId: newAccountId, delta: newAmount * newSign })
      }
    }
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimistic<Transaction>("transactions", spaceId, "update", (items) => {
        const cur = items.find((i) => i.id === id)
        if (!cur) return { items }
        const merged = { ...cur, ...updates }
        const record: Record<string, unknown> = { ...merged }
        if ("accountId" in updates && updates.accountId === undefined) record.accountId = null
        if ("categoryId" in updates && updates.categoryId === undefined) record.categoryId = null
        if ("note" in updates && updates.note === undefined) record.note = null
        return { items: items.map((i) => (i.id === id ? merged : i)), record }
      })
      store.invalidate(["accounts"], spaceId)
    } catch (err) {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_SAVE_ERROR)
      throw err
    }
  }, [spaceId])

  const remove = useCallback(async (id: string) => {
    const existing = store.getSnapshot<Transaction>("transactions", spaceId).items.find((i) => i.id === id)
    const deltas: Array<{ accountId?: string | null; delta: number }> = []
    if (existing) {
      const oldAmount = Number(existing.amount) || 0
      const oldSign = getTransactionSign(existing.type, existing.transferDirection)
      if (existing.accountId && oldAmount > 0 && oldSign !== 0) {
        deltas.push({ accountId: existing.accountId, delta: -(oldAmount * oldSign) })
      }
    }
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimistic<Transaction>("transactions", spaceId, "delete", (items) => ({
        items: items.filter((i) => i.id !== id),
        id,
      }))
      store.invalidate(["accounts"], spaceId)
    } catch (err) {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_DELETE_ERROR)
      throw err
    }
  }, [spaceId])

  const addTransfer = useCallback(async (params: {
    amount: number
    fromAccountId: string
    toAccountId: string
    outNote: string
    inNote: string
    loggedAt?: Date
    createdBy?: string
    creatorName?: string
  }) => {
    const pairId = uid()
    const outId = uid()
    const inId = uid()
    const nowIso = new Date().toISOString()
    const loggedAtIso = (params.loggedAt ?? new Date()).toISOString()
    const outRecord = {
      id: outId,
      spaceId,
      amount: params.amount,
      type: "transfer",
      transferPairId: pairId,
      transferDirection: "out",
      accountId: params.fromAccountId,
      note: params.outNote,
      loggedAt: loggedAtIso,
      createdAt: nowIso,
      createdBy: params.createdBy,
      creatorName: params.creatorName,
    } as unknown as Transaction
    const inRecord = {
      id: inId,
      spaceId,
      amount: params.amount,
      type: "transfer",
      transferPairId: pairId,
      transferDirection: "in",
      accountId: params.toAccountId,
      note: params.inNote,
      loggedAt: loggedAtIso,
      createdAt: nowIso,
      createdBy: params.createdBy,
      creatorName: params.creatorName,
    } as unknown as Transaction

    const deltas = params.amount > 0
      ? [
          { accountId: params.fromAccountId, delta: -params.amount },
          { accountId: params.toAccountId, delta: params.amount },
        ]
      : []
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimisticCustom<Transaction>("transactions", spaceId, {
        apply: (items) => [...items, outRecord, inRecord],
        rollback: (current) => current.filter((i) => i.id !== outId && i.id !== inId),
        persistFn: () =>
          store.persist("transfers", "add", {
            spaceId,
            pairId,
            outId,
            inId,
            fromAccountId: params.fromAccountId,
            toAccountId: params.toAccountId,
            amount: params.amount,
            outNote: params.outNote,
            inNote: params.inNote,
            loggedAt: loggedAtIso,
            createdAt: nowIso,
          }),
      })
      store.invalidate(["accounts"], spaceId)
    } catch (err) {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_SAVE_ERROR)
      throw err
    }
    return { pairId, outId, inId }
  }, [spaceId])

  const updateTransfer = useCallback(async (
    pairId: string,
    sourceTxId: string,
    targetTxId: string,
    updates: { amount: number; fromAccountId: string; toAccountId: string; outNote: string; inNote: string }
  ) => {
    const snapshotItems = store.getSnapshot<Transaction>("transactions", spaceId).items
    let prevOut: Transaction | undefined = snapshotItems.find((i) => i.id === sourceTxId)
    let prevIn: Transaction | undefined = snapshotItems.find((i) => i.id === targetTxId)
    const deltas: Array<{ accountId?: string | null; delta: number }> = []
    for (const leg of [prevOut, prevIn]) {
      if (!leg) continue
      const oldAmount = Number(leg.amount) || 0
      const oldSign = getTransactionSign(leg.type, leg.transferDirection)
      if (leg.accountId && oldAmount > 0 && oldSign !== 0) {
        deltas.push({ accountId: leg.accountId, delta: -(oldAmount * oldSign) })
      }
    }
    if (updates.amount > 0) {
      deltas.push({ accountId: updates.fromAccountId, delta: -updates.amount })
      deltas.push({ accountId: updates.toAccountId, delta: updates.amount })
    }
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimisticCustom<Transaction>("transactions", spaceId, {
        apply: (items) => {
          prevOut = items.find((i) => i.id === sourceTxId)
          prevIn = items.find((i) => i.id === targetTxId)
          return items.map((i) => {
            if (i.id === sourceTxId) {
              return { ...i, amount: updates.amount, accountId: updates.fromAccountId, note: updates.outNote }
            }
            if (i.id === targetTxId) {
              return { ...i, amount: updates.amount, accountId: updates.toAccountId, note: updates.inNote }
            }
            return i
          })
        },
        rollback: (current) =>
          current.map((i) => {
            if (i.id === sourceTxId && prevOut) return prevOut
            if (i.id === targetTxId && prevIn) return prevIn
            return i
          }),
        persistFn: () => store.persist("transfers", "update", updates, pairId),
      })
      store.invalidate(["accounts"], spaceId)
    } catch (err) {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_SAVE_ERROR)
      throw err
    }
  }, [spaceId])

  const removeTransfer = useCallback(async (pairId: string, sourceTxId: string, targetTxId: string) => {
    const snapshotItems = store.getSnapshot<Transaction>("transactions", spaceId).items
    let prevOut: Transaction | undefined = snapshotItems.find((i) => i.id === sourceTxId)
    let prevIn: Transaction | undefined = snapshotItems.find((i) => i.id === targetTxId)
    const deltas: Array<{ accountId?: string | null; delta: number }> = []
    for (const leg of [prevOut, prevIn]) {
      if (!leg) continue
      const oldAmount = Number(leg.amount) || 0
      const oldSign = getTransactionSign(leg.type, leg.transferDirection)
      if (leg.accountId && oldAmount > 0 && oldSign !== 0) {
        deltas.push({ accountId: leg.accountId, delta: -(oldAmount * oldSign) })
      }
    }
    store.applyBalanceDeltas(spaceId, deltas)
    try {
      await store.mutateOptimisticCustom<Transaction>("transactions", spaceId, {
        apply: (items) => {
          prevOut = items.find((i) => i.id === sourceTxId)
          prevIn = items.find((i) => i.id === targetTxId)
          return items.filter((i) => i.id !== sourceTxId && i.id !== targetTxId)
        },
        rollback: (current) => {
          const next = [...current]
          if (prevOut && !next.some((i) => i.id === prevOut!.id)) next.push(prevOut)
          if (prevIn && !next.some((i) => i.id === prevIn!.id)) next.push(prevIn)
          return next
        },
        persistFn: () => store.persist("transfers", "delete", undefined, pairId),
      })
      store.invalidate(["accounts"], spaceId)
    } catch (err) {
      store.applyBalanceDeltas(spaceId, deltas.map((d) => ({ ...d, delta: -d.delta })))
      toast.error(GENERIC_DELETE_ERROR)
      throw err
    }
  }, [spaceId])

  const sorted = useMemo(
    () =>
      items
        .map((item) => ({ item, ts: new Date(item.loggedAt).getTime() }))
        .sort((a, b) => b.ts - a.ts)
        .map((entry) => entry.item),
    [items]
  )
  return { items: sorted, loading, error, add, update, remove, addTransfer, updateTransfer, removeTransfer }
}

export function useTasks(spaceId: string) {
  const { items, loading, error } = useTable<Task>("tasks", spaceId)

  const add = useCallback(async (task: Omit<Task, "id" | "createdAt">) => {
    const id = uid()
    const record = { ...task, id, createdAt: new Date().toISOString() } as unknown as Task
    try {
      await store.mutateOptimistic<Task>("tasks", spaceId, "add", (items) => ({
        items: [...items, record],
        record: record as unknown as Record<string, unknown>,
      }))
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
      throw new Error("add failed")
    }
    return id
  }, [spaceId])

  const toggle = useCallback(async (id: string) => {
    try {
      await store.mutateOptimistic<Task>("tasks", spaceId, "update", (items) => {
        const existing = items.find((i) => i.id === id)
        if (!existing) return { items }
        const merged = {
          ...existing,
          isCompleted: !existing.isCompleted,
          completedAt: !existing.isCompleted ? new Date().toISOString() : undefined,
        } as unknown as Task
        return { items: items.map((i) => (i.id === id ? merged : i)), record: merged as unknown as Record<string, unknown> }
      })
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
    }
  }, [spaceId])

  const remove = useCallback(async (id: string) => {
    try {
      await store.mutateOptimistic<Task>("tasks", spaceId, "delete", (items) => ({
        items: items.filter((i) => i.id !== id),
        id,
      }))
    } catch {
      toast.error(GENERIC_DELETE_ERROR)
    }
  }, [spaceId])

  const update = useCallback(async (id: string, updates: Partial<Omit<Task, "id" | "spaceId" | "createdAt">>) => {
    try {
      await store.mutateOptimistic<Task>("tasks", spaceId, "update", (items) => {
        const existing = items.find((i) => i.id === id)
        if (!existing) return { items }
        const merged = { ...existing, ...updates }
        return { items: items.map((i) => (i.id === id ? merged : i)), record: merged as unknown as Record<string, unknown> }
      })
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
    }
  }, [spaceId])

  const sorted = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return { items: sorted, loading, error, add, toggle, remove, update }
}

export function useNotes(spaceId: string) {
  const { items, loading, error } = useTable<Note>("notes", spaceId)

  const add = useCallback(async (note: Omit<Note, "id" | "createdAt" | "updatedAt">) => {
    const id = uid()
    const now = new Date().toISOString()
    const record = { ...note, id, createdAt: now, updatedAt: now } as unknown as Note
    try {
      await store.mutateOptimistic<Note>("notes", spaceId, "add", (items) => ({
        items: [...items, record],
        record: record as unknown as Record<string, unknown>,
      }))
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
      throw new Error("add failed")
    }
    return id
  }, [spaceId])

  const togglePin = useCallback(async (id: string) => {
    try {
      await store.mutateOptimistic<Note>("notes", spaceId, "update", (items) => {
        const existing = items.find((i) => i.id === id)
        if (!existing) return { items }
        const merged = { ...existing, isPinned: !existing.isPinned, updatedAt: new Date().toISOString() } as unknown as Note
        return { items: items.map((i) => (i.id === id ? merged : i)), record: merged as unknown as Record<string, unknown> }
      })
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
    }
  }, [spaceId])

  const remove = useCallback(async (id: string) => {
    try {
      await store.mutateOptimistic<Note>("notes", spaceId, "delete", (items) => ({
        items: items.filter((i) => i.id !== id),
        id,
      }))
    } catch {
      toast.error(GENERIC_DELETE_ERROR)
    }
  }, [spaceId])

  const update = useCallback(async (id: string, updates: Partial<Omit<Note, "id" | "spaceId" | "createdAt">>) => {
    try {
      await store.mutateOptimistic<Note>("notes", spaceId, "update", (items) => {
        const existing = items.find((i) => i.id === id)
        if (!existing) return { items }
        const merged = { ...existing, ...updates, updatedAt: new Date().toISOString() } as unknown as Note
        return { items: items.map((i) => (i.id === id ? merged : i)), record: merged as unknown as Record<string, unknown> }
      })
    } catch {
      toast.error(GENERIC_SAVE_ERROR)
    }
  }, [spaceId])

  const sorted = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return { items: sorted, loading, error, add, togglePin, remove, update }
}

export function useCategories(spaceId: string) {
  const { items, loading } = useTable<Category>("categories", spaceId)
  return { items, loading }
}

export function useCategoryKeywords(spaceId: string) {
  return useTable<CategoryKeyword>("categoryKeywords", spaceId).items
}

export function useAccounts(spaceId: string) {
  const { items, loading } = useTable<Account>("accounts", spaceId)
  const subscribeOrder = useCallback(
    (cb: () => void) => subscribeAccountOrder(spaceId, cb),
    [spaceId]
  )
  const order = useSyncExternalStore(
    subscribeOrder,
    () => getAccountOrder(spaceId),
    getServerAccountOrder
  )
  const sorted = useMemo(() => sortAccountsByOrder(items, order), [items, order])
  return { items: sorted, loading }
}

export function useProfile(userId?: string) {
  const { items } = useTable<Profile>("profiles", undefined)
  return userId ? items.find((p) => p.id === userId) : undefined
}

export function useSpaceMembers(spaceId?: string) {
  return useTable<SpaceMember>("spaceMembers", spaceId).items
}

export async function updateProfile(id: string, updates: Partial<Omit<Profile, "id" | "createdAt">>): Promise<void> {
  await store.mutateOptimistic<Profile>("profiles", undefined, "update", (items) => {
    const existing = items.find((i) => i.id === id)
    const merged = { ...(existing ?? { id, createdAt: new Date().toISOString() }), ...updates, updatedAt: new Date().toISOString() } as unknown as Profile
    const next = existing ? items.map((i) => (i.id === id ? merged : i)) : [...items, merged]
    return { items: next, record: merged as unknown as Record<string, unknown> }
  })
}

export async function updateSpaceMember(spaceId: string, userId: string, updates: Partial<Omit<SpaceMember, "id" | "spaceId" | "userId" | "joinedAt">>): Promise<void> {
  await store.mutateOptimistic<SpaceMember>("spaceMembers", spaceId, "update", (items) => {
    const existing = items.find((m) => m.spaceId === spaceId && m.userId === userId)
    if (!existing) return { items }
    const merged = { ...existing, ...updates }
    return { items: items.map((i) => (i.id === existing.id ? merged : i)), record: merged as unknown as Record<string, unknown> }
  })
}

export function useSpace(defaultSpaceId: string) {
  return defaultSpaceId
}
