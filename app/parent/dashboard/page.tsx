import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { LazyPortalCharts } from "@/components/dashboard/lazy-dashboard-charts"

export default function PortalDashboard() {
  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-12">
        <LazyPortalCharts />
      </div>
    </DashboardLayout>
  )
}
