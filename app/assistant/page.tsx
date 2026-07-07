"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { useAuthStore, useTeacherStatsStore, useAssignmentStore, useCommunicationStore, useStudentStore } from "@/lib/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LayoutDashboard, Users, ClipboardCheck, BookMarked, FileText, Calendar, Bell, Info, Award, Video, BookOpen, Layout, ShieldCheck, Megaphone, MessageSquare, Settings, CreditCard } from "lucide-react"
import { useRouter } from "next/navigation"

export default function AssistantDashboard() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const { stats, fetchStats, subscribe: subscribeStats } = useTeacherStatsStore()
  const { classes, fetchClasses } = useAssignmentStore()
  const { notices, fetchNotices, subscribe: subscribeNotices } = useCommunicationStore()
  const { students, fetchStudents } = useStudentStore()

  // Get assigned class name
  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id
  const assignedClass = classes.find((c: any) => c.id === assignedClassId)

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchStats(user.schoolId, user.id)
      fetchClasses(user.schoolId)
      fetchNotices(user.schoolId)
      
      if (assignedClassId) {
        fetchStudents(user.schoolId, assignedClassId)
      }
      
      const unsubStats = subscribeStats(user.schoolId, user.id)
      const unsubNotices = subscribeNotices(user.schoolId)
      
      return () => {
        unsubStats()
        unsubNotices()
      }
    }
  }, [user, assignedClassId, fetchStats, fetchClasses, fetchNotices, fetchStudents, subscribeStats, subscribeNotices])

  const quickStats = [
    { label: "Assigned Class", value: assignedClass ? `${assignedClass.name}-${assignedClass.section}` : 'N/A', icon: <Users size={20} />, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Total Students", value: students.length, icon: <Users size={20} />, color: "text-indigo-600", bg: "bg-indigo-50" },
    { label: "Today Attendance", value: `${stats.todayAttendance}%`, icon: <ClipboardCheck size={20} />, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Active Homework", value: stats.pendingAssignments, icon: <BookMarked size={20} />, color: "text-orange-600", bg: "bg-orange-50" },
  ]

  return (
    <DashboardLayout role="assistant">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
              <LayoutDashboard className="text-primary" /> Assistant Overview
            </h1>
            <p className="text-muted-foreground font-medium italic mt-1">Monitoring class academic progress and daily oversight</p>
          </div>
          <div className="px-4 py-2 bg-primary/10 border border-primary/20 rounded-2xl flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-primary uppercase tracking-widest">Active Academic Tracking</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickStats.map((stat, i) => (
            <Card key={i} className="border-none shadow-sm hover:shadow-md transition-all group">
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className={`p-4 ${stat.bg} ${stat.color} rounded-2xl transition-transform group-hover:scale-110`}>
                    {stat.icon}
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{stat.label}</p>
                    <p className="text-2xl font-black">{stat.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Notifications */}
          <Card className="lg:col-span-1 border-none shadow-sm h-fit">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                <Bell size={16} className="text-primary" /> Notifications
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {notices.length > 0 ? (
                  notices.slice(0, 5).map((notice: any, idx: number) => (
                    <div key={idx} className="p-3 bg-muted/20 rounded-xl border border-muted/30 flex gap-3">
                      <div className="mt-1">
                        <Info size={14} className="text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-bold leading-tight">{notice.title}</p>
                        <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2">{notice.content}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 bg-muted/30 rounded-2xl border border-dashed border-muted-foreground/20 text-center py-12">
                    <p className="text-xs font-bold text-muted-foreground">No recent alerts for your assigned class</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Combined Academic & Class Oversight */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-none shadow-sm">
              <CardHeader>
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <ClipboardCheck size={16} className="text-primary" /> Academic Management
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-orange-50/50 rounded-3xl p-6 border border-orange-100 flex flex-col items-center text-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                      <BookMarked size={24} />
                    </div>
                    <div>
                      <h3 className="font-black text-base uppercase">Copy Checking</h3>
                      <p className="text-[10px] text-muted-foreground mt-1">Review and grade daily homework submissions</p>
                    </div>
                    <button 
                      onClick={() => router.push('/assistant/homework')}
                      className="w-full py-2 bg-orange-600 text-white text-[10px] font-black uppercase rounded-xl shadow-lg shadow-orange-200"
                    >
                      Open Homework
                    </button>
                  </div>

                  <div className="bg-rose-50/50 rounded-3xl p-6 border border-rose-100 flex flex-col items-center text-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
                      <Video size={24} />
                    </div>
                    <div>
                      <h3 className="font-black text-base uppercase">Live Class</h3>
                      <p className="text-[10px] text-muted-foreground mt-1">Host online video sessions for students</p>
                    </div>
                    <button 
                      onClick={() => router.push('/assistant/live-classes')}
                      className="w-full py-2 bg-rose-600 text-white text-[10px] font-black uppercase rounded-xl shadow-lg shadow-rose-200"
                    >
                      Join Class
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-primary/5">
              <CardHeader>
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <Calendar size={16} className="text-primary" /> Class Oversight
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-4">
                  <button onClick={() => router.push('/assistant/my-class')} className="flex-1 min-w-[150px] p-4 bg-white rounded-2xl border border-primary/10 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <BookOpen size={20} className="text-blue-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">My Class</span>
                  </button>
                  <button onClick={() => router.push('/assistant/chapters')} className="flex-1 min-w-[150px] p-4 bg-white rounded-2xl border border-primary/10 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <Layout size={20} className="text-purple-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Syllabus</span>
                  </button>
                  <button onClick={() => router.push('/assistant/attendance')} className="flex-1 min-w-[150px] p-4 bg-white rounded-2xl border border-primary/10 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <ClipboardCheck size={20} className="text-emerald-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Attendance</span>
                  </button>
                  <button onClick={() => router.push('/assistant/timetable')} className="flex-1 min-w-[150px] p-4 bg-white rounded-2xl border border-primary/10 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <Calendar size={20} className="text-orange-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Timetable</span>
                  </button>
                  <button onClick={() => router.push('/assistant/students')} className="flex-1 min-w-[150px] p-4 bg-white rounded-2xl border border-primary/10 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <Users size={20} className="text-indigo-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Students</span>
                  </button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-secondary/20">
              <CardHeader>
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <ShieldCheck size={16} className="text-primary" /> Management & Support
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-4">
                  <button onClick={() => router.push('/assistant/my-duty')} className="flex-1 min-w-[120px] p-4 bg-white rounded-2xl border border-border/50 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <ClipboardCheck size={20} className="text-primary" />
                    <span className="text-[10px] font-black uppercase tracking-widest">My Duty</span>
                  </button>
                  <button onClick={() => router.push('/assistant/notices')} className="flex-1 min-w-[120px] p-4 bg-white rounded-2xl border border-border/50 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <Megaphone size={20} className="text-amber-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Notice Board</span>
                  </button>
                  <button onClick={() => router.push('/assistant/id-card')} className="flex-1 min-w-[120px] p-4 bg-white rounded-2xl border border-border/50 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <CreditCard size={20} className="text-indigo-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">My ID Card</span>
                  </button>
                  <button onClick={() => router.push('/assistant/complaints')} className="flex-1 min-w-[120px] p-4 bg-white rounded-2xl border border-border/50 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <MessageSquare size={20} className="text-red-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Complaints</span>
                  </button>
                  <button onClick={() => router.push('/settings')} className="flex-1 min-w-[120px] p-4 bg-white rounded-2xl border border-border/50 hover:shadow-md transition-all flex flex-col items-center gap-2">
                    <Settings size={20} className="text-slate-600" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Settings</span>
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
