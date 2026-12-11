"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import { Dashboard } from "@/components/dashboard"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import Link from "next/link"

export default function Home() {
  const { user, isPending } = useAuth()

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
        <Card className="w-full max-w-sm text-center">
          <CardHeader>
            <CardTitle className="text-2xl">
              <Image src="/icon-32.png" alt="LifeDeck" width={32} height={32} className="mx-auto" priority />
            </CardTitle>
            <CardDescription>Personal & Household Command Center</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Link href="/sign-in" className={buttonVariants({ size: "lg", className: "w-full" })}>Sign In</Link>
            <Link href="/sign-up" className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}>Create Account</Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return <Dashboard />
}
