"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  IndianRupee, CreditCard
} from "lucide-react"
import { useAuthStore, useAccountantStatsStore, useFeeStore } from "@/lib/store"
import { useEffect } from "react"
import { useRouter } from "next/navigation"

function StatCard({ title, value, icon, isLoading }: {
  title: string; value: string | number; icon: React.ReactNode; isLoading?: boolean
}) {
  return (
    <Card className="relative overflow-hidden border-none bg-card/40 backdrop-blur-md group hover:bg-card/60 transition-all duration-300">
      <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-125 duration-500" />
      <CardContent className="p-5">
        {isLoading ? (
          <div className="animate-pulse space-y-2">
            <div className="h-3 w-16 bg-muted rounded" />
            <div className="h-6 w-24 bg-muted rounded" />
          </div>
        ) : (
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1 opacity-70">{title}</p>
              <p className="text-2xl font-black text-foreground">{value}</p>
              <p className="mt-2 flex items-center gap-1 text-[9px] font-black uppercase text-emerald-600"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live</p>
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary shadow-inner">
              {icon}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default function AccountantCharts() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { stats, isLoading, fetchStats, subscribe: subscribeStats } = useAccountantStatsStore()
  const { transactions, fetchFees, subscribe: subscribeFees } = useFeeStore()

  useEffect(() => {
    if (user?.schoolId) {
      fetchStats(user.schoolId)
      fetchFees(user.schoolId)
      const unsubFees = subscribeFees(user.schoolId)
      const unsubStats = subscribeStats(user.schoolId)
      return () => {
        unsubFees()
        unsubStats()
      }
    }
  }, [user?.schoolId, fetchStats, fetchFees, subscribeFees, subscribeStats])

  const formatLakh = (v: number) => v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${(v / 1000).toFixed(0)}K`

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">
            {user?.schoolName || "Accountant Dashboard"}
          </h1>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">Finance & Fee Management Control</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-primary/20" onClick={() => router.push('/accountant/fees')}>
            <IndianRupee size={16} /> Collect Fee
          </button>
          <button onClick={() => router.push('/accountant/fees')} className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border">
            <CreditCard size={16} /> Fee Structure
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard title="Total Collection" value={formatLakh(stats.totalCollection)} icon={<IndianRupee size={20} />} isLoading={isLoading} />
        <StatCard title="Today" value={formatLakh(stats.todayCollection)} icon={<CreditCard size={20} />} isLoading={isLoading} />
      </div>

      <div>
        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Recent Transactions</CardTitle></CardHeader>
          <CardContent>
             <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="py-2 px-2 text-muted-foreground font-medium text-[10px]">Student</th>
                      <th className="py-2 px-2 text-muted-foreground font-medium text-[10px]">Amount</th>
                      <th className="py-2 px-2 text-muted-foreground font-medium text-[10px] text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.slice(0, 5).map((t) => (
                      <tr key={t.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                        <td className="py-3 px-2 font-bold">{t.student_name}</td>
                        <td className="py-3 px-2 text-emerald-600 font-black">₹ {t.amount}</td>
                        <td className="py-3 px-2 text-right text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {transactions.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-muted-foreground">No recent transactions</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
