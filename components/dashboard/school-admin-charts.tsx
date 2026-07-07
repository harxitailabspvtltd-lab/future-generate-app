"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useStatsStore, useAuthStore, useFeeStore } from "@/lib/store"
import {
  GraduationCap, Users, BookOpen, ClipboardCheck, IndianRupee,
  TrendingUp, Calendar, MessageSquare, Loader2, Download
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, RadialBarChart, RadialBar,
  Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts"
import { toast } from "sonner"

const COLORS = ["#2563EB", "#FFD600", "#16A34A", "#8B5CF6", "#F97316", "#E53935", "#1E3A8A"]

function StatCard({ title, value, icon, trend, subtitle }: {
  title: string; value: string | number; icon: React.ReactNode; trend?: string; subtitle?: string
}) {
  return (
    <Card className="relative overflow-hidden border-none bg-card/40 backdrop-blur-md group hover:bg-card/60 transition-all duration-300">
      <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-125 duration-500" />
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1 opacity-70">{title}</p>
            <p className="text-2xl font-black text-foreground">{value}</p>
            {subtitle && <p className="text-[10px] text-muted-foreground/60 mt-1 font-medium">{subtitle}</p>}
            {trend && (
              <p className="text-[10px] font-bold text-emerald-500 flex items-center gap-1 mt-2">
                <TrendingUp size={10} strokeWidth={3} /> {trend}
              </p>
            )}
          </div>
          <div className="p-3 rounded-xl bg-primary/10 text-primary shadow-inner">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function SchoolAdminCharts() {
  const router = useRouter()
  const [isExporting, setIsExporting] = useState(false)
  const { stats, isLoading, fetchStats, subscribe: subscribeStats } = useStatsStore()
  const { transactions, fetchFees, subscribe: subscribeFees } = useFeeStore()
  const { user } = useAuthStore()

  useEffect(() => {
    if (user?.schoolId) {
      fetchStats(user.schoolId)
      fetchFees(user.schoolId)

      const unsubStats = subscribeStats(user.schoolId)
      const unsubFees = subscribeFees(user.schoolId)

      return () => {
        unsubStats()
        unsubFees()
      }
    }
  }, [user?.schoolId, fetchStats, fetchFees, subscribeStats, subscribeFees])

  // Real-time chart placeholders that will update as data grows
  const attendanceMonthly = [
    { month: 'Current', present: 95, absent: 5 }
  ]
  const feeCollectionMonthly = [
    { month: 'Total', collected: stats.totalFees, pending: 0, total: stats.totalFees }
  ]

  const handleExcelExport = async () => {
    if (!user?.schoolId || isExporting) return
    setIsExporting(true)
    try {
      const { exportSchoolWorkbook } = await import("@/lib/admin-excel-export")
      const result = await exportSchoolWorkbook(user.schoolId, user.schoolName || "School")
      toast.success(`Excel exported: ${result.sheetCount} sheets, ${result.recordCount} records`)
    } catch (error: any) {
      console.error("School Excel export error:", error)
      toast.error(error?.message || "Excel export failed")
    } finally {
      setIsExporting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">
            {user?.schoolName || "School Admin Dashboard"}
          </h1>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">Management Control Panel</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExcelExport}
            disabled={isExporting}
            className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 disabled:cursor-wait disabled:opacity-60"
          >
            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {isExporting ? "Preparing Excel" : "Export School Data"}
          </button>
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-primary/20" onClick={() => router.push('/principal/teachers')}>
            <Users size={16} /> Add Teacher
          </button>
          <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border" onClick={() => router.push('/principal/students')}>
            <GraduationCap size={16} /> Add Student
          </button>
          <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border" onClick={() => router.push('/principal/complaints')}>
            <MessageSquare size={16} /> Notice Board
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Students" value={(stats.totalStudents || 0).toLocaleString()} icon={<GraduationCap size={20} />} trend="+0%" />
        <StatCard title="Total Teachers" value={stats.totalTeachers || 0} icon={<Users size={20} />} />
        <StatCard title="Fee Collected" value={`₹${((stats.totalFees || 0) / 1000).toFixed(1)}K`} icon={<IndianRupee size={20} />} />
        <StatCard title="Avg Attendance" value={`${stats.avgAttendance || 0}%`} icon={<ClipboardCheck size={20} />} />
      </div>

      {/* Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Monthly Attendance */}
        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Current Attendance Rate (%)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={[
                { 
                  month: 'Current', 
                  present: stats.avgAttendance || 0, 
                  absent: Math.max(0, 100 - (stats.avgAttendance || 0)) 
                }
              ]}>
                <defs>
                  <linearGradient id="attGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.90 0.01 250)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="oklch(0.50 0.03 260)" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="oklch(0.50 0.03 260)" />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="present" stroke="#10b981" fill="url(#attGrad)" strokeWidth={2.5} name="Present %" />
                <Area type="monotone" dataKey="absent" stroke="#ef4444" fill="#ef4444" fillOpacity={0.1} strokeWidth={2} name="Absent %" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* 2. Fee Collection Monthly */}
        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Overall Fee Collection</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={[
                { month: 'Total', collected: stats.totalFees, pending: stats.totalPending, total: stats.totalFees + stats.totalPending }
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.90 0.01 250)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="oklch(0.50 0.03 260)" />
                <YAxis tick={{ fontSize: 11 }} stroke="oklch(0.50 0.03 260)" tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} formatter={(value: number) => `${(value / 1000).toFixed(1)}K`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="collected" fill="#10b981" name="Collected" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" fill="#f59e0b" name="Pending" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="total" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} name="Total Target" />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 7: Recent Transactions */}
      <Card className="border-border/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <IndianRupee size={18} className="text-primary" />
            Recent Fee Collections
          </CardTitle>
          <button className="text-xs font-bold text-primary hover:underline" onClick={() => router.push('/principal/fees')}>
            View All
          </button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="py-3 px-4 text-muted-foreground font-medium uppercase text-[10px]">Student</th>
                  <th className="py-3 px-4 text-muted-foreground font-medium uppercase text-[10px]">Amount</th>
                  <th className="py-3 px-4 text-muted-foreground font-medium uppercase text-[10px]">Mode</th>
                  <th className="py-3 px-4 text-muted-foreground font-medium uppercase text-[10px] text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 5).map((t) => (
                  <tr key={t.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-4 px-4 font-bold">{t.student_name}</td>
                    <td className="py-4 px-4 text-emerald-600 font-black">₹ {t.amount}</td>
                    <td className="py-4 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${t.payment_mode === "Online" ? "bg-blue-100 text-blue-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {t.payment_mode}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-muted-foreground">No recent transactions</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
