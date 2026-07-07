import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { LazyTeacherCharts } from "@/components/dashboard/lazy-dashboard-charts"

export default function TeacherDashboard() {
  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-12">
        <LazyTeacherCharts />
      </div>
    </DashboardLayout>
  )
}
