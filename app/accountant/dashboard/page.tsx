import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { LazyAccountantCharts } from "@/components/dashboard/lazy-dashboard-charts"

export default function AccountantDashboard() {
  return (
    <DashboardLayout role="accountant">
      <div className="flex flex-col gap-12">
        <LazyAccountantCharts />
      </div>
    </DashboardLayout>
  )
}
