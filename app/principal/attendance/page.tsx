"use client"

import { useState, useEffect, useCallback } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Search, Users, Loader2, UserCheck, CheckCircle2, AlertCircle, Clock, CalendarOff, X, ChevronRight } from "lucide-react"
import { useAttendanceStore, useAuthStore, useClassStore, useStudentStore, useSessionStore } from "@/lib/store"
import { toast } from "sonner"

// ─── Animated Digital Clock Component ──────────────────────────────
function DigitalClock({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  const [time, setTime] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t) }, [])

  const hh = time.getHours().toString().padStart(2, '0')
  const mm = time.getMinutes().toString().padStart(2, '0')
  const ss = time.getSeconds().toString().padStart(2, '0')

  return (
    <div className="flex flex-col items-center gap-6 py-4">
      {/* Live Digital Clock Display */}
      <div className="bg-black rounded-2xl px-8 py-5 shadow-2xl shadow-amber-500/20 border border-amber-500/30">
        <div className="font-mono text-5xl font-black tracking-widest text-amber-400 tabular-nums flex items-center gap-2">
          <span className="animate-pulse">{hh}</span>
          <span className="opacity-60 animate-pulse">:</span>
          <span className="animate-pulse">{mm}</span>
          <span className="text-2xl opacity-40 self-end mb-1">:{ss}</span>
        </div>
        <p className="text-center text-amber-500/60 text-[10px] font-bold uppercase tracking-widest mt-2">LIVE TIME</p>
      </div>

      {/* Time Picker */}
      <div className="flex flex-col items-center gap-2 w-full">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Select Arrival Time</p>
        <input
          type="time"
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border-2 border-amber-300/50 bg-amber-50/5 text-foreground font-mono text-xl font-bold text-center focus:outline-none focus:border-amber-400 transition-colors"
        />
        <button
          onClick={() => onChange(`${hh}:${mm}`)}
          className="text-[10px] font-bold text-amber-600 uppercase hover:text-amber-500 transition-colors"
        >
          Use Current Time ({hh}:{mm})
        </button>
      </div>
    </div>
  )
}

const STATUS_CONFIG = {
  present: { label: 'Present', icon: CheckCircle2, color: 'bg-emerald-600 text-white shadow-emerald-200', ring: 'ring-emerald-400' },
  absent:  { label: 'Absent',  icon: AlertCircle,  color: 'bg-red-500 text-white shadow-red-200',     ring: 'ring-red-400' },
  late:    { label: 'Late',    icon: Clock,         color: 'bg-amber-500 text-white shadow-amber-200', ring: 'ring-amber-400' },
  leave:   { label: 'Leave',   icon: CalendarOff,   color: 'bg-blue-500 text-white shadow-blue-200',   ring: 'ring-blue-400' },
} as const

type StatusKey = keyof typeof STATUS_CONFIG

export default function AttendanceSystemPage() {
  const { dailyRecords, isLoading, fetchDailyAttendance, markDailyAttendance, subscribe } = useAttendanceStore()
  const { user } = useAuthStore()
  const { classes, fetchClasses } = useClassStore()
  const { students, fetchStudents } = useStudentStore()
  const { activeSession, fetchActiveSession } = useSessionStore()

  const [selectedClass, setSelectedClass] = useState("")
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [isMarking, setIsMarking] = useState(false)
  const [attendanceMap, setAttendanceMap] = useState<Record<string, any>>({})
  const [search, setSearch] = useState("")

  // Modals
  const [lateModal, setLateModal] = useState<{ open: boolean; studentId: string; name: string }>({ open: false, studentId: '', name: '' })
  const [leaveModal, setLeaveModal] = useState<{ open: boolean; studentId: string; name: string }>({ open: false, studentId: '', name: '' })
  const [lateTime, setLateTime] = useState("")
  const [leaveReason, setLeaveReason] = useState("")

  useEffect(() => {
    if (user?.schoolId) { fetchClasses(user.schoolId); fetchActiveSession(user.schoolId) }
  }, [user?.schoolId])

  useEffect(() => {
    if (user?.schoolId && selectedClass) {
      fetchStudents(user.schoolId, selectedClass)
      fetchDailyAttendance(user.schoolId, selectedClass, selectedDate)
      const unsub = subscribe(user.schoolId, selectedClass, selectedDate)
      return () => unsub()
    }
  }, [user?.schoolId, selectedClass, selectedDate])

  useEffect(() => {
    const map: Record<string, any> = {}
    dailyRecords.forEach((r: any) => {
      map[r.student_id] = { status: r.status?.toLowerCase(), late_time: r.late_time, leave_reason: r.leave_reason, time: r.check_in_time }
    })
    setAttendanceMap(map)
  }, [dailyRecords])

  const handleStatusClick = (studentId: string, name: string, status: StatusKey) => {
    if (status === 'late') {
      setLateTime('')
      setLateModal({ open: true, studentId, name })
    } else if (status === 'leave') {
      setLeaveReason('')
      setLeaveModal({ open: true, studentId, name })
    } else {
      setAttendanceMap(prev => ({ ...prev, [studentId]: { status } }))
    }
  }

  const confirmLate = () => {
    if (!lateTime) { toast.error("Please select an arrival time"); return }
    setAttendanceMap(prev => ({ ...prev, [lateModal.studentId]: { status: 'late', late_time: lateTime } }))
    setLateModal({ open: false, studentId: '', name: '' })
  }

  const confirmLeave = () => {
    if (!leaveReason.trim()) { toast.error("Please enter a reason"); return }
    setAttendanceMap(prev => ({ ...prev, [leaveModal.studentId]: { status: 'leave', leave_reason: leaveReason } }))
    setLeaveModal({ open: false, studentId: '', name: '' })
  }

  const handleSaveAttendance = async () => {
    if (!user?.schoolId || !selectedClass) return
    if (!activeSession) { toast.error("No active academic session. Create one first."); return }
    setIsMarking(true)
    const records = students.map((s: any) => ({
      student_id: s.id,
      class_id: selectedClass,
      date: selectedDate,
      status: attendanceMap[s.id]?.status || 'absent',
      late_time: attendanceMap[s.id]?.late_time || null,
      leave_reason: attendanceMap[s.id]?.leave_reason || null,
      session_id: activeSession.id,
    }))
    const success = await markDailyAttendance(user.schoolId, records)
    if (success) toast.success("Attendance saved successfully! ✅")
    setIsMarking(false)
  }

  const counts = {
    present: Object.values(attendanceMap).filter((v: any) => v.status?.toLowerCase() === 'present').length,
    absent:  Object.values(attendanceMap).filter((v: any) => v.status?.toLowerCase() === 'absent').length,
    late:    Object.values(attendanceMap).filter((v: any) => v.status?.toLowerCase() === 'late').length,
    leave:   Object.values(attendanceMap).filter((v: any) => v.status?.toLowerCase() === 'leave').length,
  }

  const filteredStudents = students.filter((s: any) => s.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Daily Attendance</h1>
            <p className="text-sm text-muted-foreground font-medium">Mark present · absent · late (with time) · leave (with reason)</p>
          </div>
          <a href="/principal/attendance-summary" className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-primary text-xs font-black uppercase hover:bg-primary/20 transition-colors">
            View Summary <ChevronRight size={14} />
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left panel */}
          <Card className="lg:col-span-1 border-none shadow-sm h-fit">
            <CardHeader className="bg-muted/20 border-b">
              <CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground">Filters</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Class</label>
                <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold">
                  <option value="">Choose Class...</option>
                  {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Date</label>
                <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold" />
              </div>

              {/* Stats */}
              <div className="pt-4 space-y-2 border-t">
                {(Object.entries(STATUS_CONFIG) as [StatusKey, typeof STATUS_CONFIG[StatusKey]][]).map(([key, cfg]) => (
                  <div key={key} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <cfg.icon size={12} className="text-muted-foreground" />
                      <p className="text-[10px] font-black uppercase text-muted-foreground">{cfg.label}</p>
                    </div>
                    <p className="font-black text-sm">{counts[key]}</p>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2 border-t">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Total</p>
                  <p className="font-black text-sm">{students.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right panel */}
          <Card className="lg:col-span-3 border-none shadow-sm flex flex-col overflow-hidden">
            <div className="p-4 border-b flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-muted/20">
              <div className="relative w-full max-w-xs">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input type="text" placeholder="Search student..." value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border bg-background text-xs font-bold outline-none" />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button onClick={() => { const nm = { ...attendanceMap }; students.forEach((s: any) => { nm[s.id] = { status: 'present' } }); setAttendanceMap(nm) }}
                  className="px-3 py-2 bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase rounded-xl hover:bg-emerald-100 transition-all">
                  All Present
                </button>
                <button onClick={handleSaveAttendance} disabled={isMarking || !selectedClass}
                  className="px-6 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-xl flex items-center gap-2 shadow-lg hover:opacity-90 disabled:opacity-50">
                  {isMarking ? <Loader2 size={12} className="animate-spin" /> : <UserCheck size={12} />} Save Records
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto max-h-[600px]">
              {!selectedClass ? (
                <div className="h-full flex flex-col items-center justify-center py-32 text-muted-foreground gap-3 opacity-30 italic">
                  <Users size={64} strokeWidth={1} />
                  <p className="text-xs font-black uppercase tracking-widest">Select a class to load the register</p>
                </div>
              ) : isLoading ? (
                <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-primary" size={32} /></div>
              ) : (
                <div className="divide-y">
                  {filteredStudents.map((student: any) => {
                    const rec = attendanceMap[student.id]
                    const status: StatusKey = rec?.status || 'absent'
                    const cfg = STATUS_CONFIG[status]
                    return (
                      <div key={student.id} className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 hover:bg-muted/20 transition-colors gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black uppercase text-sm shrink-0 overflow-hidden border border-primary/20">
                            {student.id_card_photo_url ? (
                              <img src={student.id_card_photo_url} alt={student.name} className="w-full h-full object-cover" />
                            ) : (
                              student.name[0]
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{student.name}</p>
                            <div className="flex items-center gap-2 flex-wrap mt-0.5">
                              {status === 'late' && rec?.late_time && (
                                <span className="text-[9px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full">⏰ {rec.late_time}</span>
                              )}
                              {status === 'leave' && rec?.leave_reason && (
                                <span className="text-[9px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full">📝 {rec.leave_reason}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* 4-status button group */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(Object.entries(STATUS_CONFIG) as [StatusKey, typeof STATUS_CONFIG[StatusKey]][]).map(([key, c]) => (
                            <button
                              key={key}
                              onClick={() => handleStatusClick(student.id, student.name, key)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase transition-all shadow-sm ${
                                status === key ? c.color + ' shadow-lg ring-2 ' + c.ring : 'bg-muted/40 text-muted-foreground hover:bg-muted'
                              }`}
                            >
                              <c.icon size={10} />
                              {c.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* ── Late Modal ── */}
      {lateModal.open && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-amber-500/30 rounded-2xl shadow-2xl shadow-amber-500/10 w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-amber-500">Mark as Late</h2>
                <p className="text-xs text-muted-foreground font-medium">{lateModal.name}</p>
              </div>
              <button onClick={() => setLateModal({ open: false, studentId: '', name: '' })} className="p-2 hover:bg-muted rounded-xl transition-colors"><X size={16} /></button>
            </div>
            <DigitalClock value={lateTime} onChange={setLateTime} />
            <div className="flex gap-2 pt-2">
              <button onClick={() => setLateModal({ open: false, studentId: '', name: '' })}
                className="flex-1 py-2.5 rounded-xl border text-sm font-bold hover:bg-muted transition-colors">Cancel</button>
              <button onClick={confirmLate}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-black hover:bg-amber-600 transition-colors shadow-lg shadow-amber-200">
                Confirm Late
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Leave Modal ── */}
      {leaveModal.open && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-blue-500/30 rounded-2xl shadow-2xl shadow-blue-500/10 w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-blue-500">Mark as Leave</h2>
                <p className="text-xs text-muted-foreground font-medium">{leaveModal.name}</p>
              </div>
              <button onClick={() => setLeaveModal({ open: false, studentId: '', name: '' })} className="p-2 hover:bg-muted rounded-xl transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 pt-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Reason for Leave</label>
              <textarea
                value={leaveReason}
                onChange={e => setLeaveReason(e.target.value)}
                placeholder="e.g. Sick, Family function, Medical appointment..."
                rows={4}
                className="w-full px-4 py-3 rounded-xl border-2 border-blue-200/30 bg-blue-50/5 text-sm font-medium focus:outline-none focus:border-blue-400 resize-none transition-colors"
              />
            </div>
            <div className="flex gap-2">
              <button onClick={() => setLeaveModal({ open: false, studentId: '', name: '' })}
                className="flex-1 py-2.5 rounded-xl border text-sm font-bold hover:bg-muted transition-colors">Cancel</button>
              <button onClick={confirmLeave}
                className="flex-1 py-2.5 rounded-xl bg-blue-500 text-white text-sm font-black hover:bg-blue-600 transition-colors shadow-lg shadow-blue-200">
                Confirm Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
