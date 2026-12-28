"use client"

import { useEffect, useRef } from "react"
import { getClientId, invalidate } from "@/lib/data-store"

const ALL_TABLES = ["transactions", "tasks", "notes", "spaces", "spaceMembers", "accounts", "categories", "profiles"]

export function useRealtime(spaceId?: string) {
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams()
    params.set("clientId", getClientId())
    if (spaceId) params.set("spaceId", spaceId)
    const eventSource = new EventSource(`/api/sse?${params.toString()}`)

    eventSource.addEventListener("sync", (event) => {
      if (!mountedRef.current) return
      let tables = ALL_TABLES
      let eventSpaceId: string | undefined
      try {
        const payload = JSON.parse((event as MessageEvent).data) as { tables?: string[]; spaceId?: string }
        if (payload.tables?.length) tables = payload.tables
        if (payload.spaceId) eventSpaceId = payload.spaceId
      } catch {}
      invalidate(tables, eventSpaceId)
    })

    eventSource.onerror = () => {
      eventSource.close()
      if (mountedRef.current) {
        setTimeout(() => {
          if (mountedRef.current) invalidate(ALL_TABLES, spaceId)
        }, 15_000)
      }
    }

    return () => {
      eventSource.close()
    }
  }, [spaceId])
}
