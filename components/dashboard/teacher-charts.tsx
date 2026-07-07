"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  GraduationCap, BookOpen, ClipboardCheck, FileText,
  TrendingUp, Award, Clock, RefreshCw, Target, Users
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie,
  Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts"
import { useAuthStore, useTeacherStatsStore } from "@/lib/store"
import { useEffect, useState } from "react"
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

export default function TeacherCharts() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { stats, isLoading, fetchStats, subscribe } = useTeacherStatsStore()

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchStats(user.schoolId, user.id)
      const unsub = subscribe(user.schoolId, user.id)
      return () => unsub()
    }
  }, [user?.schoolId, user?.id, fetchStats, subscribe])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">
            {user?.schoolName || "Teacher Dashboard"}
          </h1>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">Academic Performance & Management</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-primary/20" onClick={() => router.push('/teacher/my-class')}>
            <Users size={16} /> Add Student
          </button>
          <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border" onClick={() => router.push('/teacher/attendance')}>
            <ClipboardCheck size={16} /> Mark Attendance
          </button>
          <button className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-secondary/80 transition-all border border-border" onClick={() => router.push('/teacher/homework')}>
            <BookOpen size={16} /> Upload Homework
          </button>
        </div>
      </div>

      {stats.myClasses === 0 && !isLoading && (
        <div className="bg-amber-50 text-amber-700 px-4 py-2 rounded-lg border border-amber-200 text-sm font-medium animate-pulse">
          ⚠️ No classes assigned yet. Contact Admin.
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="My Classes" value={stats.myClasses} icon={<BookOpen size={20} />} isLoading={isLoading} />
        <StatCard title="Total Students" value={stats.totalStudents} icon={<GraduationCap size={20} />} isLoading={isLoading} />
        <StatCard title="Today Attendance" value={`${stats.todayAttendance}%`} icon={<ClipboardCheck size={20} />} isLoading={isLoading} />
        <StatCard title="Total Homework" value={stats.pendingAssignments} icon={<FileText size={20} />} subtitle="Assigned" isLoading={isLoading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Attendance Pattern</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Present", value: stats.todayAttendance, fill: "#10b981" },
                    { name: "Absent", value: 100 - stats.todayAttendance, fill: "#ef4444" },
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

        <Card className="border-border/50">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Homework Status</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
               <BarChart data={[{ name: 'Homework', assigned: stats.pendingAssignments }]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="assigned" fill="#2563EB" name="Total Assigned" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
