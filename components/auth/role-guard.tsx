"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore, type UserRole } from "@/lib/store"
import { Spinner } from "@/components/ui/spinner"

interface RoleGuardProps {
  children: React.ReactNode
  allowedRoles: UserRole[]
}

export function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { user, isAuthenticated, isLoading } = useAuthStore()
  const router = useRouter()

  const hasFunctionalAccess = user?.role === 'teacher' && user.assignments?.some((assignment: any) =>
    allowedRoles.includes('principal') && ['librarian', 'lab_teacher'].includes(assignment.role_type)
  )
  const isAuthorized = !!user && (allowedRoles.includes(user.role) || !!hasFunctionalAccess)

  useEffect(() => {
    if (isLoading) return
    if (!isAuthenticated || !user) {
      router.replace("/")
      return
    }
    if (!isAuthorized) {
      const roleRoutes: Record<UserRole, string> = {
        system_admin: "/admin/dashboard",
        principal: "/principal/dashboard",
        teacher: "/teacher/dashboard",
        accountant: "/accountant/dashboard",
        parent: "/parent/dashboard",
        warden: "/warden/dashboard",
        driver: "/driver/dashboard",
        assistant: "/assistant",
      }
      router.replace(roleRoutes[user.role] || "/")
    }
  }, [user, isAuthenticated, isLoading, isAuthorized, router])

  if (isLoading || !isAuthorized) {
    return null
  }

  return <>{children}</>
}
