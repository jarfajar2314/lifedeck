"use client"

const STORAGE_PREFIX = "lifedeck-account-order:"
const EMPTY_ORDER: string[] = []

const cache = new Map<string, string[]>()
const listeners = new Map<string, Set<() => void>>()

function readFromStorage(spaceId: string): string[] {
  if (typeof window === "undefined" || !spaceId) return EMPTY_ORDER
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + spaceId)
    if (!raw) return EMPTY_ORDER
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.every((id) => typeof id === "string")) {
      return parsed
    }
  } catch {
    // Ignore malformed JSON in localStorage
  }
  return EMPTY_ORDER
}

export function getAccountOrder(spaceId: string): string[] {
  if (!spaceId) return EMPTY_ORDER
  const existing = cache.get(spaceId)
  if (existing) return existing
  const loaded = readFromStorage(spaceId)
  cache.set(spaceId, loaded)
  return loaded
}

export function getServerAccountOrder(): string[] {
  return EMPTY_ORDER
}

export function setAccountOrder(spaceId: string, orderedIds: string[]): void {
  if (!spaceId) return
  const next = [...orderedIds]
  cache.set(spaceId, next)
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_PREFIX + spaceId, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.get(spaceId)?.forEach((fn) => fn())
}

export function subscribeAccountOrder(spaceId: string, cb: () => void): () => void {
  if (!spaceId) return () => {}
  let set = listeners.get(spaceId)
  if (!set) {
    set = new Set()
    listeners.set(spaceId, set)
  }
  set.add(cb)
  return () => {
    set!.delete(cb)
  }
}

export function sortAccountsByOrder<T extends { id: string }>(accounts: T[], order: string[]): T[] {
  if (order.length === 0 || accounts.length <= 1) return accounts
  const indexMap = new Map<string, number>()
  order.forEach((id, idx) => indexMap.set(id, idx))

  const ordered: T[] = []
  const remaining: T[] = []

  for (const acc of accounts) {
    if (indexMap.has(acc.id)) ordered.push(acc)
    else remaining.push(acc)
  }

  ordered.sort((a, b) => indexMap.get(a.id)! - indexMap.get(b.id)!)
  return [...ordered, ...remaining]
}
