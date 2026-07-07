"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  GraduationCap, ClipboardCheck, IndianRupee,
  TrendingUp, Star, MessageSquare, Navigation
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, RadialBarChart, RadialBar,
  Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts"
import { useAuthStore, useParentStatsStore } from "@/lib/store"
import { useEffect } from "react"
import { useRouter } from "next/navigation"

const COLORS = ["#2563EB", "#FFD600", "#16A34A", "#8B5CF6", "#F97316", "#E53935", "#1E3A8A"]

function StatCard({ title, value, icon, trend, subtitle, isLoading }: {
  title: string; value: string | number; icon: React.ReactNode; trend?: string; subtitle?: string; isLoading?: boolean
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
        )}
      </CardContent>
    </Card>
  )
}

export default function PortalCharts() {
  const router = useRouter()
  const { user, setSelectedStudent } = useAuthStore()
  const { stats, isLoading, fetchStats, subscribe } = useParentStatsStore()

  useEffect(() => {
    // For parents, use selectedStudentId. For students, user.id might be student.id depending on implementation.
    const targetId = user?.selectedStudentId || user?.id
    if (user?.schoolId && targetId) {
      fetchStats(user.schoolId, targetId)
      const unsubscribe = subscribe(user.schoolId, targetId)
      return () => unsubscribe()
    }
  }, [user?.schoolId, user?.selectedStudentId, user?.id, fetchStats, subscribe])

  const currentStudent = user?.children?.find(c => c.id === user?.selectedStudentId)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <GraduationCap size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">
                {user?.schoolName || "Portal Dashboard"}
              </h1>
              {user?.children && user.children.length > 1 && (
                <select 
                  value={user.selectedStudentId} 
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  className="bg-primary/10 border-none rounded-md px-2 py-0.5 text-[10px] font-black uppercase text-primary outline-none cursor-pointer hover:bg-primary/20 transition-colors"
                >
                  {user.children.map(child => (
                    <option key={child.id} value={child.id}>Switch to {child.full_name.split(' ')[0]}</option>
                  ))}
                </select>
              )}
            </div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">
              {currentStudent?.full_name || user?.name || 'Student'} | {currentStudent?.class_name || 'Academic Portal'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-primary/20" onClick={() => router.push('/parent/fees')}>
            <IndianRupee size={16} /> Pay Fees
          </button>
          <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border" onClick={() => router.push('/parent/complaints')}>
            <MessageSquare size={16} /> Leave Request
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="outline" className="border-accent text-accent">Attendance: {stats.attendancePercentage}%</Badge>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Attendance" value={`${stats.attendancePercentage}%`} icon={<ClipboardCheck size={20} />} isLoading={isLoading} />
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Attendance Summary</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Present", value: stats.attendancePercentage, fill: "#10b981" },
                    { name: "Absent", value: 100 - stats.attendancePercentage, fill: "#ef4444" },
                  ]}
                  cx="50%" cy="50%" outerRadius={90} innerRadius={55} paddingAngle={5} dataKey="value" nameKey="name"
                  label={({ name, value }) => `${name}: ${value}%`} labelLine={false} style={{ fontSize: 11 }}
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#ef4444" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
