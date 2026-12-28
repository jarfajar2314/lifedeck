"use client"

import { uid } from "@/lib/uid"

let clientIdCache: string | null = null

export function getClientId(): string {
  if (!clientIdCache) clientIdCache = uid()
  return clientIdCache
}

// Shared client-side cache for entity API routes (/api/transactions, /api/notes,
// /api/tasks, etc). Any number of components reading the same table+space share
// one in-flight fetch and one cache entry instead of each issuing its own network
// request. Mutations apply to the cache immediately (optimistic) and roll back if
// the server call fails.

type Row = { id: string }
type Listener = () => void

interface Snapshot<T> {
  items: T[]
  loading: boolean
  error: string | null
}

interface Entry<T = unknown> {
  table: string
  spaceId?: string
  snapshot: Snapshot<T>
  promise: Promise<void> | null
  dirty: boolean
}

const store = new Map<string, Entry>()
const listeners = new Map<string, Set<Listener>>()

const EMPTY_SNAPSHOT: Snapshot<never> = { items: [], loading: true, error: null }

const API_PATHS: Record<string, string> = {
  transactions: "/api/transactions",
  transfers: "/api/transactions/transfer",
  tasks: "/api/tasks",
  notes: "/api/notes",
  spaces: "/api/spaces",
  spaceMembers: "/api/spaces/members",
  accounts: "/api/accounts",
  categories: "/api/categories",
  categoryKeywords: "/api/category-keywords",
  profiles: "/api/profiles",
}

function keyOf(table: string, spaceId?: string): string {
  return spaceId ? `${table}:${spaceId}` : table
}

function emit(k: string): void {
  listeners.get(k)?.forEach((fn) => fn())
}

function entryFor<T>(table: string, spaceId?: string): Entry<T> {
  const k = keyOf(table, spaceId)
  let e = store.get(k) as Entry<T> | undefined
  if (!e) {
    e = { table, spaceId, snapshot: { items: [], loading: true, error: null }, promise: null, dirty: false }
    store.set(k, e)
  }
  return e
}

function setSnapshot<T>(e: Entry<T>, snapshot: Snapshot<T>): void {
  e.snapshot = snapshot
  emit(keyOf(e.table, e.spaceId))
}

function apiPath(table: string): string {
  const path = API_PATHS[table]
  if (!path) throw new Error(`Unknown table: ${table}`)
  return path
}

export async function list<T>(table: string, spaceId?: string): Promise<T[]> {
  const path = apiPath(table)
  const params = new URLSearchParams()
  if (spaceId) params.set("spaceId", spaceId)
  const qs = params.toString()
  const res = await fetch(qs ? `${path}?${qs}` : path, { credentials: "include", cache: "no-store" })
  if (!res.ok) throw new Error(`${table} list failed: ${res.status}`)
  const json = await res.json()
  return json.data as T[]
}

type QueueItem = {
  table: string
  op: "add" | "update" | "delete"
  data?: Record<string, unknown>
  id?: string
  timestamp: number
}

const QUEUE_KEY = "lifedeck-offline-queue"
const listeners$ = new Set<() => void>()

function getQueue(): QueueItem[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]")
  } catch {
    return []
  }
}

export function getQueuedCount(): number {
  return getQueue().length
}

function setQueue(q: QueueItem[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
  listeners$.forEach((fn) => fn())
}

export function subscribeQueue(cb: () => void): () => void {
  listeners$.add(cb)
  return () => listeners$.delete(cb)
}

let flushingPromise: Promise<void> | null = null

export async function flushQueue(): Promise<void> {
  if (flushingPromise) return flushingPromise
  flushingPromise = (async () => {
    while (true) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break
      const q = getQueue()
      if (q.length === 0) break
      const head = q[0]
      try {
        await persist(head.table, head.op, head.data, head.id)
      } catch {
        break
      }
      setQueue(getQueue().slice(1))
    }
  })().finally(() => {
    flushingPromise = null
  })
  return flushingPromise
}

export async function persist(table: string, op: "add" | "update" | "delete", data?: Record<string, unknown>, id?: string): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const q = getQueue()
    q.push({ table, op, data, id, timestamp: Date.now() })
    setQueue(q)
    return
  }
  const path = apiPath(table)
  const clientHeaders = { "X-Client-Id": getClientId() }
  let res: Response
  if (op === "delete") {
    res = await fetch(`${path}/${id}`, { method: "DELETE", credentials: "include", headers: clientHeaders })
  } else if (op === "add") {
    res = await fetch(path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...clientHeaders },
      body: JSON.stringify(data),
    })
  } else {
    res = await fetch(`${path}/${id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...clientHeaders },
      body: JSON.stringify(data),
    })
  }
  if (!res.ok) throw new Error(`${table} ${op} failed: ${res.status}`)
}

function load<T>(table: string, spaceId: string | undefined, silent: boolean, force = false): Promise<void> {
  const e = entryFor<T>(table, spaceId)
  if (e.promise) {
    if (force) e.dirty = true
    return e.promise
  }
  if (!silent) setSnapshot(e, { ...e.snapshot, loading: true, error: null })
  e.promise = list<T>(table, spaceId)
    .then((items) => setSnapshot(e, { items, loading: false, error: null }))
    .catch((err) => setSnapshot(e, { ...e.snapshot, loading: false, error: err instanceof Error ? err.message : String(err) }))
    .finally(() => {
      e.promise = null
      if (e.dirty) {
        e.dirty = false
        void load<T>(table, spaceId, true)
      }
    })
  return e.promise
}

// Call from an effect on mount. Serves cached data instantly (if present) while
// silently revalidating in the background; shows a loading state only on first load.
export function ensureLoaded<T>(table: string, spaceId: string | undefined): void {
  const e = entryFor<T>(table, spaceId)
  void load<T>(table, spaceId, e.snapshot.items.length > 0)
}

export function subscribe(table: string, spaceId: string | undefined, cb: Listener): () => void {
  const k = keyOf(table, spaceId)
  let set = listeners.get(k)
  if (!set) { set = new Set(); listeners.set(k, set) }
  set.add(cb)
  return () => { set!.delete(cb) }
}

export function getSnapshot<T>(table: string, spaceId: string | undefined): Snapshot<T> {
  return (store.get(keyOf(table, spaceId)) as Entry<T> | undefined)?.snapshot ?? EMPTY_SNAPSHOT
}

export function getServerSnapshot<T>(): Snapshot<T> {
  return EMPTY_SNAPSHOT
}

// Applies `updater` to the cached array synchronously, persists in the background,
// and rolls back only the affected item by ID so concurrent optimistic mutations are preserved.
export async function mutateOptimistic<T extends Row>(
  table: string,
  spaceId: string | undefined,
  op: "add" | "update" | "delete",
  updater: (items: T[]) => { items: T[]; record?: Record<string, unknown>; id?: string },
): Promise<void> {
  const e = entryFor<T>(table, spaceId)
  const prev = e.snapshot
  const { items, record, id } = updater(prev.items)
  const targetId = id || (record?.id as string | undefined)
  const prevItem = targetId ? prev.items.find((i) => i.id === targetId) : undefined
  setSnapshot(e, { items, loading: false, error: null })
  try {
    await persist(table, op, record, targetId)
  } catch (err) {
    const current = e.snapshot.items
    let rolledBack: T[]
    if (op === "add" && targetId) {
      rolledBack = current.filter((i) => i.id !== targetId)
    } else if (op === "delete" && prevItem) {
      rolledBack = current.some((i) => i.id === prevItem.id) ? current : [...current, prevItem]
    } else if (op === "update" && targetId) {
      rolledBack = prevItem
        ? current.map((i) => (i.id === targetId ? prevItem : i))
        : current.filter((i) => i.id !== targetId)
    } else {
      rolledBack = prev.items
    }
    setSnapshot(e, { ...e.snapshot, items: rolledBack })
    throw err
  }
}

export async function mutateOptimisticCustom<T extends Row>(
  table: string,
  spaceId: string | undefined,
  opts: {
    apply: (items: T[]) => T[]
    rollback: (currentItems: T[]) => T[]
    persistFn: () => Promise<void>
  },
): Promise<void> {
  const e = entryFor<T>(table, spaceId)
  const next = opts.apply(e.snapshot.items)
  setSnapshot(e, { items: next, loading: false, error: null })
  try {
    await opts.persistFn()
  } catch (err) {
    setSnapshot(e, { ...e.snapshot, items: opts.rollback(e.snapshot.items) })
    throw err
  }
}

// Directly update an item in the local cache snapshot without a server round-trip.
// Useful when the server has already been updated (e.g. account balance via
// transaction POST) and we just need the local cache to reflect the change.
export function patchCache(table: string, spaceId: string | undefined, id: string, patch: Record<string, unknown>): void {
  const e = entryFor<Record<string, unknown>>(table, spaceId)
  const updated = e.snapshot.items.map((item) => item.id === id ? { ...item, ...patch } : item)
  setSnapshot(e, { ...e.snapshot, items: updated })
}

// Optimistically applies signed balance deltas to cached accounts in a space.
export function applyBalanceDeltas(
  spaceId: string | undefined,
  deltas: Array<{ accountId?: string | null; delta: number }>,
): void {
  const agg = new Map<string, number>()
  for (const { accountId, delta } of deltas) {
    if (!accountId || !Number.isFinite(delta) || delta === 0) continue
    agg.set(accountId, (agg.get(accountId) ?? 0) + delta)
  }
  if (agg.size === 0) return
  const e = store.get(keyOf("accounts", spaceId)) as Entry<Row & Record<string, unknown>> | undefined
  if (!e || e.snapshot.items.length === 0) return
  let changed = false
  const updated = e.snapshot.items.map((item) => {
    const d = agg.get(item.id)
    if (!d) return item
    changed = true
    return { ...item, balance: (Number(item.balance) || 0) + d }
  })
  if (changed) setSnapshot(e, { ...e.snapshot, items: updated })
}

// Silently refetches cached entries for the given tables (optionally scoped to a space),
// used by realtime sync so unaffected components and spaces don't refetch unnecessarily.
export function invalidate(tables: string[], spaceId?: string): void {
  for (const e of store.values()) {
    if (!tables.includes(e.table)) continue
    if (spaceId && e.spaceId && e.spaceId !== spaceId) continue
    void load(e.table, e.spaceId, true, true)
  }
}

export function clearAll(): void {
  store.clear()
}
