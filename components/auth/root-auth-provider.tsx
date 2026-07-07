"use client"

import { useEffect } from "react"
import { useAuthStore } from "@/lib/store"
import { useAppPushToken } from "@/hooks/use-app-push-token"
import { useDailyGreetings } from "@/hooks/use-daily-greetings"

export function RootAuthProvider({ children }: { children: React.ReactNode }) {
  const checkUser = useAuthStore((s) => s.checkUser)
  const user = useAuthStore((s) => s.user)

  useAppPushToken(user?.id)
  useDailyGreetings(user)

  useEffect(() => {
    checkUser()
  }, [checkUser])

  return <>{children}</>
}
