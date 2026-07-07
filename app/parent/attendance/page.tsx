"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Clock, TrendingUp, AlertCircle, CheckCircle2, XCircle, Loader2, MapPin } from "lucide-react"
import { useAuthStore, useAttendanceStore, useHolidayStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"

const statusConfig: Record<string, { bg: string; text: string; icon: any }> = {
  Present: { bg: "bg-emerald-50", text: "text-emerald-700", icon: CheckCircle2 },
  Absent: { bg: "bg-red-50", text: "text-red-700", icon: XCircle },
  Leave: { bg: "bg-blue-50", text: "text-blue-700", icon: Clock },
  Late: { bg: "bg-orange-50", text: "text-orange-700", icon: AlertCircle },
  Holiday: { bg: "bg-indigo-50", text: "text-indigo-700", icon: Calendar },
}

export default function PortalAttendancePage() {
  const { user } = useAuthStore()
  const { holidays, fetchHolidays } = useHolidayStore()
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ present: 0, total: 0, late: 0, absent: 0 })

  useEffect(() => {
    async function getHistory() {
      const targetId = user?.selectedStudentId || user?.id
      if (!targetId || !user?.schoolId) return
      
      fetchHolidays(user.schoolId)
      
      const { data, error } = await supabase
        .from('student_attendance')
        .select('*')
        .eq('student_id', targetId)
        .order('date', { ascending: false })
        .limit(60)

      if (!error && data) {
        setHistory(data)
        // Calculate stats based on ALL fetched data (up to 60 days)
        const p = data.filter(a => a.status?.toLowerCase() === 'present').length
        const l = data.filter(a => a.status?.toLowerCase() === 'late').length
        const ab = data.filter(a => a.status?.toLowerCase() === 'absent').length
        setStats({ present: p, late: l, absent: ab, total: data.length })
      }
      setLoading(false)
    }

    getHistory()
    
    if (user?.schoolId) {
      const targetId = user?.selectedStudentId || user?.id
      const channel = supabase.channel(`parent-att-${targetId}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'student_attendance', 
          filter: `student_id=eq.${targetId}` 
        }, () => getHistory())
        .subscribe()
      return () => { supabase.removeChannel(channel) }
    }
  }, [user?.schoolId, user?.selectedStudentId, user?.id])

  // Real-time scores based on latest 3 days
  const latestRecords = history.slice(0, 3)
  const latestTotal = latestRecords.length
  const latestPresent = latestRecords.filter(a => a.status?.toLowerCase() === 'present' || a.status?.toLowerCase() === 'late').length
  const latestLate = latestRecords.filter(a => a.status?.toLowerCase() === 'late').length
  const latestAbsent = latestRecords.filter(a => a.status?.toLowerCase() === 'absent').length
  
  const attendancePct = latestTotal > 0 ? Math.round((latestPresent / latestTotal) * 100) : 0

  const displayLog: any[] = [...history.map(h => ({ ...h, type: 'record' }))]
  holidays.forEach(h => {
    if (!displayLog.find(d => d.date === h.date)) {
      displayLog.push({ date: h.date, status: 'Holiday', title: h.title, type: 'holiday' })
    }
  })
  displayLog.sort((a, b) => b.date.localeCompare(a.date))

  const getStatusConfig = (status: string) => {
    const s = status?.charAt(0).toUpperCase() + status?.slice(1).toLowerCase()
    return statusConfig[s] || statusConfig['Absent']
  }

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Attendance Record</h1>
          <p className="text-sm text-muted-foreground font-medium italic">Monitoring child's punctuality and presence</p>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" size={40} /></div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-emerald-100 bg-emerald-50/20 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase text-emerald-800 tracking-widest">Attendance Score</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-emerald-600">{attendancePct}%</div>
                  <p className="text-[10px] text-muted-foreground mt-1 font-bold">Based on latest 3 days</p>
                </CardContent>
              </Card>
              <Card className="border-orange-100 bg-orange-50/20 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase text-orange-800 tracking-widest">Late Arrivals</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-orange-600">{latestLate}</div>
                  <p className="text-[10px] text-muted-foreground mt-1 font-bold">Instances in last 3 days</p>
                </CardContent>
              </Card>
              <Card className="border-red-100 bg-red-50/20 shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[10px] font-black uppercase text-red-800 tracking-widest">Unexcused Absences</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-black text-red-600">{latestAbsent}</div>
                  <p className="text-[10px] text-muted-foreground mt-1 font-bold">Days missed in last 3 days</p>
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-xl border-border/50 overflow-hidden">
              <CardHeader className="bg-muted/30 border-b">
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <Calendar size={16} className="text-primary" /> Comprehensive Log
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border/40">
                  {displayLog.slice(0, 30).map((day, idx) => {
                    const config = getStatusConfig(day.status)
                    return (
                      <div key={idx} className="flex items-center justify-between p-5 hover:bg-muted/20 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 ${config.bg} ${config.text} border-current/10 group-hover:scale-110 transition-transform`}>
                            <config.icon size={20} />
                          </div>
                          <div>
                            <span className="text-sm font-black text-foreground">{new Date(day.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            <div className="flex flex-wrap gap-2 mt-1">
                               {day.method && day.method !== 'Manual' && (
                                  <span className="text-[8px] font-black uppercase px-1.5 py-0.5 bg-secondary rounded flex items-center gap-1">
                                     <MapPin size={8} /> {day.method}
                                  </span>
                               )}
                               {day.status?.toLowerCase() === 'late' && (day.late_time || day.check_in_time) && (
                                  <span className="text-[8px] font-black uppercase text-orange-600 px-1.5 py-0.5 bg-orange-50 rounded flex items-center gap-1">
                                     <Clock size={8} /> {day.late_time ? day.late_time.slice(0, 5) : (day.check_in_time && new Date(day.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
                                  </span>
                               )}
                               {day.status?.toLowerCase() === 'leave' && day.leave_reason && (
                                  <span className="text-[8px] font-black uppercase text-blue-600 px-1.5 py-0.5 bg-blue-50 rounded flex items-center gap-1">
                                     <AlertCircle size={8} /> {day.leave_reason}
                                  </span>
                               )}
                               {day.status?.toLowerCase() === 'present' && day.check_in_time && (
                                  <span className="text-[8px] font-black uppercase text-muted-foreground flex items-center gap-1">
                                     <Clock size={8} /> {new Date(day.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                               )}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase border-2 tracking-tighter ${config.bg} ${config.text} border-current/10 shadow-sm`}>
                          {day.status}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
