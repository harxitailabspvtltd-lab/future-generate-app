import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { LazySchoolAdminCharts } from "@/components/dashboard/lazy-dashboard-charts"

export default function SchoolAdminDashboard() {
  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-12">
        <LazySchoolAdminCharts />
      </div>
    </DashboardLayout>
  )
}
