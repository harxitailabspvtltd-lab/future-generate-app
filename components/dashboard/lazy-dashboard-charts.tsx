"use client"

import dynamic from "next/dynamic"

function DashboardChartsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-lg bg-muted/60" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6">
        <div className="h-80 animate-pulse rounded-lg bg-muted/50" />
      </div>
    </div>
  )
}

export const LazySchoolAdminCharts = dynamic(() => import("@/components/dashboard/school-admin-charts"), {
  loading: DashboardChartsLoading,
  ssr: false,
})

export const LazyTeacherCharts = dynamic(() => import("@/components/dashboard/teacher-charts"), {
  loading: DashboardChartsLoading,
  ssr: false,
})

export const LazyAccountantCharts = dynamic(() => import("@/components/dashboard/accountant-charts"), {
  loading: DashboardChartsLoading,
  ssr: false,
})

export const LazyPortalCharts = dynamic(() => import("@/components/dashboard/portal-charts"), {
  loading: DashboardChartsLoading,
  ssr: false,
})
