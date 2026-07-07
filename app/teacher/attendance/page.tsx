"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Search, ClipboardCheck, UserCheck, UserX, Clock, Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { useAuthStore, useClassStore, useStudentStore, useAttendanceStore } from "@/lib/store"
import { toast } from "sonner"

export default function AttendancePage() {
  const { user } = useAuthStore()
  const { classes, isLoading: loadingClasses, fetchClassByTeacher, subscribe: subscribeClasses } = useClassStore()
  const { students, fetchStudents, subscribe: subscribeStudents } = useStudentStore()
  const { dailyRecords, isLoading: loadingAttendance, fetchDailyAttendance, markDailyAttendance, subscribe: subscribeAttendance } = useAttendanceStore()

  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [selectedClass, setSelectedClass] = useState<string>("")
  const [attendanceData, setAttendanceData] = useState<Record<string, { status: string, lateTime?: string }>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [search, setSearch] = useState("")

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
      const unsubClasses = subscribeClasses(user.schoolId, user.id)
      return () => unsubClasses()
    }
  }, [user?.schoolId, user?.id])

  // Auto-select class if only one is available
  useEffect(() => {
    if (classes.length === 1 && !selectedClass) {
      setSelectedClass(classes[0].id)
    }
  }, [classes, selectedClass])

  useEffect(() => {
    if (user?.schoolId && selectedClass) {
      fetchStudents(user.schoolId, selectedClass)
      fetchDailyAttendance(user.schoolId, selectedClass, date)
      
      const unsubStudents = subscribeStudents(user.schoolId, selectedClass)
      const unsubAttendance = subscribeAttendance(user.schoolId, selectedClass)
      
      return () => {
        unsubStudents()
        unsubAttendance()
      }
    }
  }, [user?.schoolId, selectedClass, date])

  // Sync attendanceData with dailyRecords from store
  useEffect(() => {
    const newData: Record<string, { status: string, lateTime?: string }> = {}
    
    // First, initialize all current class students with empty status
    students.forEach(s => {
      newData[s.id] = { status: '' }
    })

    // Then overwrite with records from DB if they exist
    if (dailyRecords) {
      dailyRecords.forEach(r => {
        newData[r.student_id] = { status: r.status, lateTime: r.check_in_time ? new Date(r.check_in_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : undefined }
      })
    }
    setAttendanceData(newData)
  }, [dailyRecords, students])

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendanceData(prev => ({
      ...prev,
      [studentId]: { 
        ...prev[studentId], 
        status,
        lateTime: status === 'Late' ? (prev[studentId]?.lateTime || new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) : undefined
      }
    }))
  }

  const handleTimeChange = (studentId: string, time: string) => {
    setAttendanceData(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], lateTime: time }
    }))
  }

  const handleSaveAttendance = async () => {
    if (!user?.schoolId || !selectedClass) return
    setIsSubmitting(true)

    const dataToSave = Object.entries(attendanceData)
      .filter(([_, data]) => data.status !== '') // Don't save unselected students
      .map(([studentId, data]) => ({
        student_id: studentId,
        class_id: selectedClass,
        date,
        status: data.status,
        check_in_time: data.status === 'Late' ? `${date}T${data.lateTime}:00Z` : null,
        late_time: data.status === 'Late' ? data.lateTime : null,
        method: 'Manual' as const
      }))

    if (dataToSave.length === 0) {
      toast.error("No attendance data to save")
      setIsSubmitting(false)
      return
    }

    const success = await markDailyAttendance(user.schoolId, dataToSave)
    if (success) {
      toast.success("Attendance saved successfully")
    } else {
      toast.error("Failed to save attendance")
    }
    setIsSubmitting(false)
  }

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase())
  )

  const stats = {
    present: Object.values(attendanceData).filter(d => d.status?.toLowerCase() === 'present').length,
    absent: Object.values(attendanceData).filter(d => d.status?.toLowerCase() === 'absent').length,
    leave: Object.values(attendanceData).filter(d => d.status?.toLowerCase() === 'leave').length,
    late: Object.values(attendanceData).filter(d => d.status?.toLowerCase() === 'late').length,
  }

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Attendance Register</h1>
            <p className="text-sm text-muted-foreground font-medium">Daily attendance management with real-time sync</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
            >
              <option value="">Select Class</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name}-{c.section}</option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-4 py-2 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
            />
            <button 
              onClick={handleSaveAttendance}
              disabled={isSubmitting || !selectedClass}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase hover:opacity-90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <ClipboardCheck size={16} />} 
              Save Records
            </button>
          </div>
        </div>

        {selectedClass ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-emerald-50 border-emerald-100">
                <CardContent className="pt-6 text-center">
                  <p className="text-2xl font-black text-emerald-600">{stats.present}</p>
                  <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Present</p>
                </CardContent>
              </Card>
              <Card className="bg-red-50 border-red-100">
                <CardContent className="pt-6 text-center">
                  <p className="text-2xl font-black text-red-600">{stats.absent}</p>
                  <p className="text-[10px] font-black text-red-800 uppercase tracking-widest">Absent</p>
                </CardContent>
              </Card>
              <Card className="bg-orange-50 border-orange-100">
                <CardContent className="pt-6 text-center">
                  <p className="text-2xl font-black text-orange-600">{stats.late}</p>
                  <p className="text-[10px] font-black text-orange-800 uppercase tracking-widest">Late Arrival</p>
                </CardContent>
              </Card>
              <Card className="bg-blue-50 border-blue-100">
                <CardContent className="pt-6 text-center">
                  <p className="text-2xl font-black text-blue-600">{stats.leave}</p>
                  <p className="text-[10px] font-black text-blue-800 uppercase tracking-widest">On Leave</p>
                </CardContent>
              </Card>
            </div>

            <Card className="border-border/50 shadow-xl shadow-foreground/5">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <div className="relative w-full max-w-xs">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                  <input
                    type="text"
                    placeholder="Search student..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-secondary/30 border-none rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <button 
                    onClick={() => {
                      const newData = { ...attendanceData }
                      students.forEach(s => newData[s.id] = { status: 'Present' })
                      setAttendanceData(newData)
                    }}
                    className="text-[10px] font-black text-emerald-600 uppercase hover:underline"
                  >
                    All Present
                  </button>
                  <span className="text-muted-foreground opacity-30">|</span>
                  <button 
                    onClick={() => {
                      const newData = { ...attendanceData }
                      students.forEach(s => newData[s.id] = { status: 'Absent' })
                      setAttendanceData(newData)
                    }}
                    className="text-[10px] font-black text-red-600 uppercase hover:underline"
                  >
                    All Absent
                  </button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-muted/30 border-b">
                        <th className="text-left py-4 px-6 text-[10px] font-black uppercase text-muted-foreground">Roll</th>
                        <th className="text-left py-4 px-6 text-[10px] font-black uppercase text-muted-foreground">Student Name</th>
                        <th className="text-center py-4 px-6 text-[10px] font-black uppercase text-muted-foreground">Status Selection</th>
                        <th className="text-right py-4 px-6 text-[10px] font-black uppercase text-muted-foreground">Arrival Info</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {loadingAttendance ? (
                        <tr><td colSpan={4} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></td></tr>
                      ) : filteredStudents.length === 0 ? (
                        <tr><td colSpan={4} className="py-20 text-center text-muted-foreground font-bold italic">No students found in this class.</td></tr>
                      ) : filteredStudents.map((s) => {
                        const currentStatus = attendanceData[s.id]?.status?.toLowerCase()
                        return (
                          <tr key={s.id} className="hover:bg-secondary/5 transition-colors group">
                            <td className="py-4 px-6"><span className="text-xs font-black text-muted-foreground">{s.roll}</span></td>
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-xs overflow-hidden border border-primary/20">
                                  {s.id_card_photo_url ? (
                                    <img src={s.id_card_photo_url} alt={s.name} className="w-full h-full object-cover" />
                                  ) : (
                                    s.name[0]
                                  )}
                                </div>
                                <span className="text-sm font-bold text-foreground">{s.name}</span>
                              </div>                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center justify-center gap-3">
                                <div className="relative w-full max-w-[140px]">
                                  <select
                                    value={attendanceData[s.id]?.status || ""}
                                    onChange={(e) => handleStatusChange(s.id, e.target.value)}
                                    className={`w-full appearance-none px-4 py-2 rounded-xl border-2 font-black text-[10px] uppercase outline-none transition-all cursor-pointer ${
                                      currentStatus === 'present' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                                      currentStatus === 'absent' ? 'border-red-200 bg-red-50 text-red-700' :
                                      currentStatus === 'late' ? 'border-orange-200 bg-orange-50 text-orange-700' :
                                      currentStatus === 'leave' ? 'border-blue-200 bg-blue-50 text-blue-700' :
                                      'border-border bg-card text-muted-foreground'
                                    }`}
                                  >
                                    <option value="">Select Status</option>
                                    <option value="Present">Present</option>
                                    <option value="Absent">Absent</option>
                                    <option value="Late">Late Arrival</option>
                                    <option value="Leave">On Leave</option>
                                  </select>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-right">
                              {currentStatus === 'late' ? (
                                <div className="flex items-center justify-end gap-2 animate-in slide-in-from-right-2 duration-200">
                                  <Clock size={14} className="text-orange-500" />
                                  <input
                                    type="time"
                                    value={attendanceData[s.id]?.lateTime || ""}
                                    onChange={(e) => handleTimeChange(s.id, e.target.value)}
                                    className="px-2 py-1 rounded border border-orange-200 bg-orange-50 text-[10px] font-black text-orange-700 outline-none"
                                  />
                                </div>
                              ) : currentStatus === 'present' ? (
                                <CheckCircle2 size={16} className="text-emerald-500 ml-auto" />
                              ) : currentStatus === 'absent' ? (
                                <AlertCircle size={16} className="text-red-500 ml-auto" />
                              ) : null}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <div className="text-center py-32 bg-card rounded-2xl border-2 border-dashed flex flex-col items-center gap-4">
            {loadingClasses ? (
              <Loader2 size={48} className="text-primary animate-spin" />
            ) : (
              <>
                <Calendar size={48} className="text-muted-foreground opacity-20" />
                <div className="max-w-xs">
                  <h3 className="text-lg font-bold text-foreground">
                    {classes.length === 0 ? "No Class Assigned" : "Select a Class"}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {classes.length === 0 
                      ? "You are not assigned as a class teacher for any class. Please contact the administrator." 
                      : "Please select a class from the dropdown above to start marking daily attendance."}
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
