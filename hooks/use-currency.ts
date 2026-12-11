"use client"

import { useAuth } from "@/components/auth-provider"
import { useProfile } from "@/hooks/use-db"

export function useCurrency(): string {
  const { user } = useAuth()
  const profile = useProfile(user?.id)
  return profile?.currency || "IDR"
}
