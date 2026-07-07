"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAttendanceStore, useStaffAttendanceStore, useAuthStore, useClassStore, useTeacherStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { CheckCircle2, AlertCircle, Clock, CalendarOff, TrendingUp, ArrowLeft, Users, GraduationCap, X, Loader2 } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

const S_COLORS: Record<string, string> = { present: "bg-[#16A34A]", absent: "bg-[#DC2626]", late: "bg-[#F59E0B]", leave: "bg-[#8B5CF6]", Present: "bg-[#16A34A]", Absent: "bg-[#DC2626]", Late: "bg-[#F59E0B]", Leave: "bg-[#8B5CF6]" }
const S_TEXT: Record<string, string> = { present: "text-emerald-600 bg-emerald-50", absent: "text-red-600 bg-red-50", late: "text-amber-600 bg-amber-50", leave: "text-blue-600 bg-blue-50", Present: "text-emerald-600 bg-emerald-50", Absent: "text-red-600 bg-red-50", Late: "text-amber-600 bg-amber-50", Leave: "text-blue-600 bg-blue-50" }

function LeaveGrantModal({ staff, onClose, onGrant }: { staff: any; onClose: () => void; onGrant: (reason: string) => void }) {
  const [reason, setReason] = useState("")
  return (
    <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-blue-500/30 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-blue-500">Grant Leave</h2>
            <p className="text-xs text-muted-foreground">{staff?.profiles?.full_name || staff?.name}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-xl"><X size={16} /></button>
        </div>
        <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for leave..." rows={3}
          className="w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none" />
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-bold hover:bg-muted transition-colors">Cancel</button>
          <button onClick={() => { if (!reason.trim()) { toast.error("Enter a reason"); return } onGrant(reason) }}
            className="flex-1 py-2.5 rounded-xl bg-blue-500 text-white text-sm font-black hover:bg-blue-600 shadow-lg">
            Confirm Leave
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AttendanceSummaryPage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses } = useClassStore()
  const { teachers, fetchTeachers } = useTeacherStore()
  const { weekHistory, fetchWeekHistory, subscribe: subStudent } = useAttendanceStore()
  const { todayRecords, staffWeekHistory, fetchTodayStaffAttendance, fetchStaffWeekHistory, grantLeave, subscribe: subStaff } = useStaffAttendanceStore()

  const [tab, setTab] = useState<"student" | "staff">("student")
  const [todayStudents, setTodayStudents] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [leaveModal, setLeaveModal] = useState<any>(null)
  const [isGranting, setIsGranting] = useState(false)
  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!user?.schoolId) return
    fetchClasses(user.schoolId)
    fetchTeachers(user.schoolId)
    fetchWeekHistory(user.schoolId)
    fetchTodayStaffAttendance(user.schoolId)
    fetchStaffWeekHistory(user.schoolId)
    loadTodayStudents(user.schoolId)
    const u1 = subStudent(user.schoolId, null, today)
    const u2 = subStaff(user.schoolId)
    return () => { u1?.(); u2?.() }
  }, [user?.schoolId])

  useEffect(() => { if (user?.schoolId) loadTodayStudents(user.schoolId) }, [weekHistory])
  useEffect(() => { if (user?.schoolId) fetchTodayStaffAttendance(user.schoolId) }, [staffWeekHistory])

  const loadTodayStudents = async (sid: string) => {
    setIsLoading(true)
    const { data } = await supabase
      .from('student_attendance')
      .select('*, students:student_id(full_name), classes:class_id(name, section)')
      .eq('school_id', sid).eq('date', today).order('created_at', { ascending: false })
    setTodayStudents(data || [])
    setIsLoading(false)
  }

  const handleGrantLeave = async (reason: string) => {
    if (!user?.schoolId || !leaveModal) return
    setIsGranting(true)
    const ok = await grantLeave(user.schoolId, leaveModal.staff_id || leaveModal.id, reason)
    if (ok) toast.success(`Leave granted to ${leaveModal?.profiles?.full_name || leaveModal?.name}`)
    else toast.error("Failed to grant leave")
    setIsGranting(false)
    setLeaveModal(null)
  }

  // --- 7-day chart data ---
  const last7 = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return d.toISOString().split('T')[0] })

  const studentByDate = last7.map(date => {
    const recs = weekHistory.filter((r: any) => r.date === date)
    return { date, label: date === today ? 'Today' : new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }), total: recs.length, present: recs.filter((r: any) => r.status === 'present').length, absent: recs.filter((r: any) => r.status === 'absent').length, late: recs.filter((r: any) => r.status === 'late').length, leave: recs.filter((r: any) => r.status === 'leave').length }
  })

  const staffByDate = last7.map(date => {
    const recs = staffWeekHistory.filter((r: any) => r.date === date)
    return { date, label: date === today ? 'Today' : new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }), total: recs.length, present: recs.filter((r: any) => r.status === 'Present').length, absent: recs.filter((r: any) => r.status === 'Absent').length, late: recs.filter((r: any) => r.status === 'Late').length, leave: recs.filter((r: any) => r.status === 'Leave').length }
  })

  // Staff absent today (not in todayRecords) — principal can grant leave
  const allStaffIds = teachers.map((t: any) => t.id)
  const presentStaffIds = new Set(todayRecords.map((r: any) => r.staff_id))
  const absentStaff = teachers.filter((t: any) => !presentStaffIds.has(t.id))

  const chartData = tab === 'student' ? studentByDate : staffByDate
  const feedData = tab === 'student' ? todayStudents : todayRecords
  const todayCounts = {
    present: feedData.filter((r: any) => r.status === 'present' || r.status === 'Present').length,
    absent: tab === 'student' ? feedData.filter((r: any) => r.status === 'absent').length : absentStaff.length,
    late: feedData.filter((r: any) => r.status === 'late' || r.status === 'Late').length,
    leave: feedData.filter((r: any) => r.status === 'leave' || r.status === 'Leave').length,
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight flex items-center gap-3"><TrendingUp className="text-primary" size={26} /> Attendance Summary</h1>
            <p className="text-sm text-muted-foreground mt-1">Realtime feed · 7-day history · Auto-reset weekly</p>
          </div>
          <Link href="/principal/attendance" className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted/50 border text-xs font-black uppercase hover:bg-muted transition-colors">
            <ArrowLeft size={14} /> Mark Attendance
          </Link>
        </div>

        {/* Toggle */}
        <div className="flex items-center gap-2 p-1 bg-muted/40 rounded-2xl w-fit border">
          <button onClick={() => setTab('student')} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all ${tab === 'student' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}>
            <GraduationCap size={16} /> Students
          </button>
          <button onClick={() => setTab('staff')} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all ${tab === 'staff' ? 'bg-primary text-primary-foreground shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}>
            <Users size={16} /> Staff
          </button>
        </div>

        {/* Today Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Present', count: todayCounts.present, icon: CheckCircle2, bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-600' },
            { label: 'Absent', count: todayCounts.absent, icon: AlertCircle, bg: 'bg-red-50 border-red-200', text: 'text-red-600' },
            { label: 'Late', count: todayCounts.late, icon: Clock, bg: 'bg-amber-50 border-amber-200', text: 'text-amber-600' },
            { label: 'Leave', count: todayCounts.leave, icon: CalendarOff, bg: 'bg-blue-50 border-blue-200', text: 'text-blue-600' },
          ].map(s => (
            <Card key={s.label} className={`border ${s.bg}`}>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-[10px] font-black uppercase ${s.text}`}>{s.label} Today</p>
                    <p className={`text-3xl font-black mt-1 ${s.text}`}>{s.count}</p>
                  </div>
                  <s.icon className={`${s.text} opacity-30`} size={36} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 7-Day Bar Chart */}
        <Card className="border-none shadow-sm">
          <CardHeader className="border-b bg-muted/20"><CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground">7-Day Overview — {tab === 'student' ? 'Students' : 'Staff'}</CardTitle></CardHeader>
          <CardContent className="p-6">
            <div className="flex items-end gap-3 h-36 overflow-x-auto pb-2">
              {chartData.map((day: any) => (
                <div key={day.date} className="flex flex-col items-center gap-2 min-w-[56px]">
                  <div className="flex flex-col-reverse w-10 rounded-lg overflow-hidden bg-muted/30" style={{ height: '96px' }}>
                    {day.total > 0 && <>
                      <div className="bg-emerald-500 w-full transition-all" style={{ height: `${(day.present / day.total) * 96}px` }} />
                      <div className="bg-amber-500 w-full transition-all" style={{ height: `${(day.late / day.total) * 96}px` }} />
                      <div className="bg-blue-500 w-full transition-all" style={{ height: `${(day.leave / day.total) * 96}px` }} />
                      <div className="bg-red-500 w-full transition-all" style={{ height: `${(day.absent / day.total) * 96}px` }} />
                    </>}
                  </div>
                  <span className={`text-[9px] font-black text-center ${day.date === today ? 'text-primary' : 'text-muted-foreground'}`}>{day.label}</span>
                  {day.total > 0 && <span className="text-[9px] font-bold text-muted-foreground">{day.present}/{day.total}</span>}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4 mt-4 flex-wrap">
              {[['bg-emerald-500','Present'],['bg-red-500','Absent'],['bg-amber-500','Late'],['bg-blue-500','Leave']].map(([c,l]) => (
                <div key={l} className="flex items-center gap-1.5"><div className={`w-3 h-3 rounded-sm ${c}`} /><span className="text-[10px] font-bold text-muted-foreground">{l}</span></div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Staff: Absent list with Grant Leave */}
        {tab === 'staff' && absentStaff.length > 0 && (
          <Card className="border-red-200/50 shadow-sm">
            <CardHeader className="border-b bg-red-50/30">
              <CardTitle className="text-xs font-black uppercase tracking-widest text-red-600 flex items-center gap-2">
                <AlertCircle size={14} /> Absent Today — Principal Can Grant Leave ({absentStaff.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {absentStaff.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between px-6 py-4 border-b last:border-0 hover:bg-muted/20">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase text-sm">
                      {t.name?.[0]}
                    </div>
                    <div>
                      <p className="font-bold text-sm">{t.name}</p>
                      <p className="text-[10px] text-muted-foreground">{t.subject || t.role}</p>
                    </div>
                  </div>
                  <button onClick={() => setLeaveModal({ ...t, staff_id: t.id, profiles: { full_name: t.name } })}
                    className="px-4 py-2 rounded-xl bg-blue-500 text-white text-xs font-black hover:bg-blue-600 transition-colors shadow-sm flex items-center gap-1.5">
                    <CalendarOff size={12} /> Grant Leave
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Staff on Leave today */}
        {tab === 'staff' && todayRecords.filter((r: any) => r.status === 'Leave').length > 0 && (
          <Card className="border-blue-200/50 shadow-sm">
            <CardHeader className="border-b bg-blue-50/30">
              <CardTitle className="text-xs font-black uppercase tracking-widest text-blue-600 flex items-center gap-2">
                <CalendarOff size={14} /> On Approved Leave Today
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {todayRecords.filter((r: any) => r.status === 'Leave').map((r: any) => (
                <div key={r.id} className="flex items-center justify-between px-6 py-4 border-b last:border-0">
                  <div>
                    <p className="font-bold text-sm">{r.profiles?.full_name}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{r.profiles?.role}</p>
                  </div>
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full max-w-[150px] text-right">📝 {r.leave_reason || 'Leave Granted'}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Late staff today */}
        {tab === 'staff' && todayRecords.filter((r: any) => r.status === 'Late').length > 0 && (
          <Card className="border-amber-200/50 shadow-sm">
            <CardHeader className="border-b bg-amber-50/30">
              <CardTitle className="text-xs font-black uppercase tracking-widest text-amber-600 flex items-center gap-2">
                <Clock size={14} /> Late Arrivals Today
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {todayRecords.filter((r: any) => r.status === 'Late').map((r: any) => (
                <div key={r.id} className="flex items-center justify-between px-6 py-4 border-b last:border-0">
                  <div>
                    <p className="font-bold text-sm">{r.profiles?.full_name}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{r.profiles?.role}</p>
                  </div>
                  <span className="text-xs font-black text-amber-600 bg-amber-50 px-3 py-1 rounded-full">⏰ {r.check_in_time?.slice(0,5)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Student Late/Leave drill-down */}
        {tab === 'student' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-amber-200/50 shadow-sm">
              <CardHeader className="border-b bg-amber-50/30">
                <CardTitle className="text-xs font-black uppercase tracking-widest text-amber-600 flex items-center gap-2">
                  <Clock size={14} /> Late Students Today ({todayStudents.filter(r => r.status === 'late').length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-56 overflow-y-auto">
                {todayStudents.filter(r => r.status === 'late').length === 0
                  ? <p className="text-center text-xs italic text-muted-foreground py-8">None late today 🎉</p>
                  : todayStudents.filter(r => r.status === 'late').map(r => (
                    <div key={r.id} className="flex items-center justify-between px-5 py-3 border-b last:border-0">
                      <div>
                        <p className="text-sm font-bold">{r.students?.full_name}</p>
                        <p className="text-[10px] text-muted-foreground">{r.classes?.name} {r.classes?.section}</p>
                      </div>
                      <span className="text-xs font-black text-amber-600 bg-amber-50 px-3 py-1 rounded-full">⏰ {r.late_time?.slice(0,5)}</span>
                    </div>
                  ))}
              </CardContent>
            </Card>
            <Card className="border-blue-200/50 shadow-sm">
              <CardHeader className="border-b bg-blue-50/30">
                <CardTitle className="text-xs font-black uppercase tracking-widest text-blue-600 flex items-center gap-2">
                  <CalendarOff size={14} /> On Leave Today ({todayStudents.filter(r => r.status === 'leave').length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-56 overflow-y-auto">
                {todayStudents.filter(r => r.status === 'leave').length === 0
                  ? <p className="text-center text-xs italic text-muted-foreground py-8">None on leave today 🎉</p>
                  : todayStudents.filter(r => r.status === 'leave').map(r => (
                    <div key={r.id} className="flex items-center justify-between px-5 py-3 border-b last:border-0 gap-3">
                      <div>
                        <p className="text-sm font-bold">{r.students?.full_name}</p>
                        <p className="text-[10px] text-muted-foreground">{r.classes?.name} {r.classes?.section}</p>
                      </div>
                      <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full max-w-[130px] text-right">📝 {r.leave_reason}</span>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Live Feed */}
        <Card className="border-none shadow-sm">
          <CardHeader className="border-b bg-muted/20 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground">🔴 Live Feed — Today ({tab === 'student' ? 'Students' : 'Staff'})</CardTitle>
            <span className="text-[10px] text-muted-foreground font-bold">Auto-updates in realtime</span>
          </CardHeader>
          <CardContent className="p-0 max-h-72 overflow-y-auto">
            {isLoading ? <div className="flex items-center justify-center py-10"><Loader2 className="animate-spin text-primary" size={24} /></div>
            : feedData.length === 0 ? <p className="text-center text-xs italic text-muted-foreground py-10">No records yet today.</p>
            : feedData.map((r: any) => (
              <div key={r.id} className="flex items-center gap-4 px-6 py-3 border-b last:border-0 hover:bg-muted/20">
                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${S_COLORS[r.status] || 'bg-muted'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{tab === 'student' ? r.students?.full_name : r.profiles?.full_name}</p>
                  <p className="text-[10px] text-muted-foreground">{tab === 'student' ? `${r.classes?.name} ${r.classes?.section}` : r.profiles?.role}</p>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${S_TEXT[r.status] || 'text-muted-foreground bg-muted/30'}`}>{r.status}</span>
                  {(r.status === 'late' || r.status === 'Late') && (r.late_time || r.check_in_time) && <p className="text-[9px] text-amber-600">⏰ {(r.late_time || r.check_in_time)?.slice(0,5)}</p>}
                  {(r.status === 'leave' || r.status === 'Leave') && r.leave_reason && <p className="text-[9px] text-blue-600 max-w-[100px] truncate">📝 {r.leave_reason}</p>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {leaveModal && <LeaveGrantModal staff={leaveModal} onClose={() => setLeaveModal(null)} onGrant={handleGrantLeave} />}
    </DashboardLayout>
  )
}
