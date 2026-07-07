"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Clock, Search, Maximize2, X, Save } from "lucide-react"
import { useAuthStore, useTeacherStore, useAccountantStore, useStaffAttendanceStore, useHolidayStore } from "@/lib/store"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { getAttendanceOtpCode, getAttendanceOtpSecondsRemaining } from "@/lib/attendance-qr"

export default function PrincipalTeacherAttendancePage() {
  const { user, updateStaffLateTime } = useAuthStore()
  const { teachers, assistants, fetchTeachers, subscribe: subscribeTeachers } = useTeacherStore()
  const { accountants, fetchAccountants, subscribe: subscribeAccountants } = useAccountantStore()
  const { attendance, isLoading, fetchAttendance, subscribe } = useStaffAttendanceStore()
  const { holidays, fetchHolidays } = useHolidayStore()
  const [currentMonth, setCurrentMonth] = useState(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()).slice(0, 7))
  const [search, setSearch] = useState("")
  const [fullScreenOtp, setFullScreenOtp] = useState<null | "in" | "out">(null)
  const [otpTick, setOtpTick] = useState(Date.now())
  const [lateCutoffTime, setLateCutoffTime] = useState("08:00")
  const [isSavingCutoff, setIsSavingCutoff] = useState(false)

  useEffect(() => {
    if (!user?.schoolId) return

    fetchTeachers(user.schoolId)
    fetchAccountants(user.schoolId)
    fetchAttendance(user.schoolId, undefined, currentMonth)
    fetchHolidays(user.schoolId)

    const unsubscribeAttendance = subscribe(user.schoolId, undefined, currentMonth)
    const unsubscribeTeachers = subscribeTeachers(user.schoolId)
    const unsubscribeAccountants = subscribeAccountants(user.schoolId)

    return () => {
      unsubscribeAttendance()
      unsubscribeTeachers()
      unsubscribeAccountants()
    }
  }, [
    user?.schoolId,
    currentMonth,
    fetchTeachers,
    fetchAccountants,
    fetchAttendance,
    fetchHolidays,
    subscribe,
    subscribeTeachers,
    subscribeAccountants,
  ])

  useEffect(() => {
    setLateCutoffTime((user?.staffLateTime || "08:00:00").slice(0, 5))
  }, [user?.staffLateTime])

  useEffect(() => {
    const updateTick = () => setOtpTick(Date.now())
    updateTick()
    const timer = window.setInterval(updateTick, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const checkInOtp = getAttendanceOtpCode("CHECK_IN", user?.schoolId, otpTick)
  const checkOutOtp = getAttendanceOtpCode("CHECK_OUT", user?.schoolId, otpTick)
  const fullScreenValue = fullScreenOtp === "in" ? checkInOtp : checkOutOtp
  const fullScreenTitle = fullScreenOtp === "in" ? "Check-In Password" : "Check-Out Password"
  const secondsRemaining = getAttendanceOtpSecondsRemaining(otpTick)
  const refreshLabel = `${Math.floor(secondsRemaining / 60)}:${String(secondsRemaining % 60).padStart(2, "0")}`

  const renderOtpBox = (value: string, tone: "emerald" | "red") => (
    <div className={`w-full max-w-[360px] rounded-3xl border-2 bg-white p-7 text-center shadow-inner ${tone === "emerald" ? "border-emerald-200" : "border-red-200"}`}>
      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">One Time Password</p>
      <div className={`mt-4 select-all rounded-2xl border bg-background px-5 py-5 font-mono text-5xl font-black tracking-[0.18em] sm:text-6xl ${tone === "emerald" ? "text-emerald-700" : "text-red-700"}`}>
        {value}
      </div>
      <p className="mt-4 text-xs font-bold text-muted-foreground">Staff will enter this 6 digit code.</p>
    </div>
  )

  // Attendance Logic
  const getDaysInMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-').map(Number)
    const daysCount = new Date(year, month, 0).getDate()
    return Array.from({ length: daysCount }, (_, i) => {
      const d = new Date(year, month - 1, i + 1)
      const dayNum = i + 1
      const dayStr = String(dayNum).padStart(2, '0')
      const monthStrPadded = String(month).padStart(2, '0')
      return {
        date: `${year}-${monthStrPadded}-${dayStr}`,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        isSunday: d.getDay() === 0
      }
    })
  }

  const days = getDaysInMonth(currentMonth)

  const formatAttendanceTime = (value?: string | null) => {
    if (!value) return ""
    if (value.includes("T")) {
      const parsed = new Date(value)
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Kolkata",
        })
      }
    }
    return value.slice(0, 5)
  }

  const getStatusForDay = (teacherId: string, date: string, isSunday: boolean) => {
    if (isSunday) return { status: 'H', title: 'Sunday', color: 'bg-blue-100 text-blue-700 font-bold' }
    
    // Check if it's a marked holiday
    const holiday = holidays.find((h: any) => h.date === date)
    if (holiday && holiday.type === 'all') {
      return { status: 'H', title: holiday.title || 'Holiday', color: 'bg-blue-100 text-blue-700 font-bold' }
    }

    const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    // Future dates
    if (date > istToday) return { status: '-', title: 'Future Date', color: 'text-muted-foreground' }

    const record = attendance.find((a: any) => (a.staff_id === teacherId || a.teacher_id === teacherId) && a.date === date)
    if (record) {
      const status = String(record.status || '').toLowerCase()
      const checkInLabel = formatAttendanceTime(record.check_in_time || record.late_time)
      const checkOutLabel = formatAttendanceTime(record.check_out_time)
      const checkoutRemaining = (status === 'present' || status === 'late') && !!checkInLabel && !checkOutLabel
      const timeTitle = [
        checkInLabel ? `Check-in: ${checkInLabel}` : '',
        checkOutLabel ? `Check-out: ${checkOutLabel}` : '',
        checkoutRemaining ? 'Checkout Remaining' : '',
      ].filter(Boolean).join(' | ')
      const pendingColor = 'bg-red-100 text-red-700 border border-red-200 font-bold'

      if (status === 'present') {
        return {
          status: 'P',
          title: `Present${timeTitle ? ` (${timeTitle})` : ''}`,
          color: checkoutRemaining ? pendingColor : 'bg-emerald-100 text-emerald-700 font-bold',
          record,
          checkInLabel,
          checkOutLabel,
          checkoutRemaining,
        }
      }
      if (status === 'late') {
        return {
          status: 'L',
          title: `Late${timeTitle ? ` (${timeTitle})` : ''}`,
          color: checkoutRemaining ? pendingColor : 'bg-amber-100 text-amber-700 font-bold',
          record,
          checkInLabel,
          checkOutLabel,
          checkoutRemaining,
        }
      }
      if (status === 'leave') return { status: 'Lv', title: `Leave: ${record.leave_reason || 'Granted'}`, color: 'bg-blue-100 text-blue-700 font-bold', record }
      if (status === 'half_day') return { status: 'HD', title: 'Half Day', color: 'bg-purple-100 text-purple-700 font-bold', record }
    }
    return { status: 'A', title: 'Absent', color: 'bg-red-100 text-red-700 font-bold' }
  }

  const allStaff = [
    ...teachers.map(t => ({ ...t, role: 'Teacher' })),
    ...assistants.map(a => ({ ...a, role: 'Assistant' })),
    ...accountants.map(a => ({ ...a, role: 'Accountant', subject: 'Finance' }))
  ]

  const filteredStaff = allStaff.filter(s => s.name.toLowerCase().includes(search.toLowerCase()))

  const saveLateCutoffTime = async () => {
    if (!lateCutoffTime) {
      toast.error("Please select staff late time.")
      return
    }
    setIsSavingCutoff(true)
    const ok = await updateStaffLateTime(`${lateCutoffTime}:00`)
    setIsSavingCutoff(false)
    if (ok) toast.success("Staff late time saved.")
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Staff Attendance</h1>
            <p className="text-sm text-muted-foreground font-medium">Manage daily attendance and live OTP codes</p>
          </div>
        </div>

        <Tabs defaultValue="report" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
            <TabsTrigger value="report">Attendance Report</TabsTrigger>
            <TabsTrigger value="qr">OTP Code</TabsTrigger>
          </TabsList>

          <TabsContent value="qr">
            <Card className="mb-6 border-2 border-amber-500/20 bg-amber-50/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-black uppercase tracking-tight text-amber-700">
                  <Clock size={18} /> Staff Late Time Counter
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Mark staff late after</label>
                  <input
                    type="time"
                    value={lateCutoffTime}
                    onChange={(e) => setLateCutoffTime(e.target.value)}
                    className="h-11 rounded-xl border bg-background px-4 text-sm font-black outline-none ring-primary transition-all focus:ring-2"
                  />
                </div>
                <button
                  type="button"
                  onClick={saveLateCutoffTime}
                  disabled={isSavingCutoff}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-amber-600/20 transition-all hover:bg-amber-700 disabled:opacity-60"
                >
                  <Save size={16} /> {isSavingCutoff ? "Saving" : "Save Time"}
                </button>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <Card className="border-2 border-emerald-500/20 bg-emerald-50/10">
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-xl font-black text-emerald-600 uppercase">Check-In Password</CardTitle>
                  <p className="text-xs text-muted-foreground">Enter this code to mark daily arrival</p>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-6 pt-4">
                  {renderOtpBox(checkInOtp, "emerald")}
                  <p className="rounded-full bg-emerald-100 px-4 py-2 text-xs font-black uppercase text-emerald-700">Refresh in {refreshLabel}</p>
                  <button
                    type="button"
                    onClick={() => setFullScreenOtp("in")}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl border border-emerald-200 bg-white text-emerald-700 font-bold hover:bg-emerald-50 transition-all"
                  >
                    <Maximize2 size={18} /> Full Screen OTP
                  </button>
                </CardContent>
              </Card>

              <Card className="border-2 border-red-500/20 bg-red-50/10">
                <CardHeader className="text-center pb-2">
                  <CardTitle className="text-xl font-black text-red-600 uppercase">Check-Out Password</CardTitle>
                  <p className="text-xs text-muted-foreground">Enter this code before leaving school</p>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-6 pt-4">
                  {renderOtpBox(checkOutOtp, "red")}
                  <p className="rounded-full bg-red-100 px-4 py-2 text-xs font-black uppercase text-red-700">Refresh in {refreshLabel}</p>
                  <button
                    type="button"
                    onClick={() => setFullScreenOtp("out")}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl border border-red-200 bg-white text-red-700 font-bold hover:bg-red-50 transition-all"
                  >
                    <Maximize2 size={18} /> Full Screen OTP
                  </button>
                </CardContent>
              </Card>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium">
              <p className="font-bold mb-1 flex items-center gap-2"><Clock size={16} /> Important Rules:</p>
              <ul className="list-disc pl-5 space-y-1 opacity-90 text-xs">
                <li>OTP codes are unique to your school ID.</li>
                <li>OTP codes refresh automatically every 2 minutes.</li>
                <li>Staff members <strong>must</strong> complete Check-In first.</li>
                <li>Open this OTP screen at the school entry/exit gate.</li>
              </ul>
            </div>
          </TabsContent>

          <TabsContent value="report">
            <Card>
              <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <Calendar size={18} className="text-primary" /> 
                  Monthly Record: {new Date(currentMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </CardTitle>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input 
                      type="text" 
                      placeholder="Search staff..." 
                      className="pl-9 pr-4 py-2 border rounded-lg text-sm w-48"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />
                  </div>
                  <input 
                    type="month" 
                    value={currentMonth}
                    onChange={e => setCurrentMonth(e.target.value)}
                    className="px-3 py-2 border rounded-lg text-sm font-bold"
                  />
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/50 border-b">
                      <th className="p-3 text-left font-bold text-muted-foreground uppercase text-xs sticky left-0 bg-muted/50 z-10 w-48">Staff Member</th>
                      {days.map(d => (
                        <th key={d.date} className={`p-2 text-center border-l min-w-[78px] text-[10px] font-black uppercase ${d.isSunday ? 'text-red-500 bg-red-50/50' : 'text-muted-foreground'}`}>
                          <div>{d.date.slice(8)}</div>
                          <div>{d.dayName[0]}</div>
                        </th>
                      ))}
                      <th className="p-3 text-center font-bold text-muted-foreground uppercase text-xs border-l sticky right-0 bg-muted/50 z-10 min-w-[120px]">Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStaff.map(t => {
                      let counts = { P: 0, L: 0, Lv: 0, A: 0, HD: 0, CR: 0 }
                      return (
                        <tr key={t.id} className="border-b hover:bg-secondary/20 transition-colors">
                          <td className="p-3 sticky left-0 bg-background z-10 border-r">
                            <div className="font-bold flex items-center gap-2">
                              {t.name}
                              <span className="text-[8px] px-1 rounded bg-secondary text-muted-foreground uppercase">{t.role}</span>
                            </div>
                            <div className="text-[10px] text-muted-foreground">{t.subject}</div>
                          </td>
                          {days.map(d => {
                            const { status, color, title, checkInLabel, checkOutLabel, checkoutRemaining } = getStatusForDay(t.id, d.date, d.isSunday)
                            if (status === 'P') counts.P++
                            else if (status === 'L') counts.L++
                            else if (status === 'Lv') counts.Lv++
                            else if (status === 'A') counts.A++
                            else if (status === 'HD') counts.HD++
                            if (checkoutRemaining) counts.CR++
                            
                            return (
                              <td key={d.date} className="p-1.5 border-l text-center align-middle">
                                <div 
                                  onClick={() => {
                                    if (status !== '-' && title) {
                                      toast(title, {
                                        description: `${t.name} - ${d.date}`,
                                      })
                                    }
                                  }}
                                  className={`min-h-[52px] w-[68px] mx-auto rounded-lg flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] cursor-pointer hover:opacity-80 active:scale-95 transition-all ${color}`}
                                  title={title}
                                >
                                  <span className="text-[11px] font-black leading-none">{status}</span>
                                  {checkInLabel && (
                                    <span className="whitespace-nowrap text-[8px] font-extrabold leading-none opacity-90">In {checkInLabel}</span>
                                  )}
                                  {checkOutLabel ? (
                                    <span className="whitespace-nowrap text-[8px] font-extrabold leading-none opacity-90">Out {checkOutLabel}</span>
                                  ) : checkoutRemaining ? (
                                    <span className="whitespace-nowrap text-[7px] font-black uppercase leading-none">Remaining</span>
                                  ) : null}
                                </div>
                              </td>
                            )
                          })}
                          <td className="p-2 border-l sticky right-0 bg-background z-10">
                            <div className="flex flex-wrap items-center justify-center gap-1 max-w-[120px] mx-auto">
                              {counts.P > 0 && <span className="text-[9px] font-black text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">P: {counts.P}</span>}
                              {counts.L > 0 && <span className="text-[9px] font-black text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">L: {counts.L}</span>}
                              {counts.Lv > 0 && <span className="text-[9px] font-black text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">Lv: {counts.Lv}</span>}
                              {counts.HD > 0 && <span className="text-[9px] font-black text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">HD: {counts.HD}</span>}
                              {counts.A > 0 && <span className="text-[9px] font-black text-red-700 bg-red-100 px-1.5 py-0.5 rounded">A: {counts.A}</span>}
                              {counts.CR > 0 && <span className="text-[9px] font-black text-red-700 border border-red-200 bg-red-100 px-1.5 py-0.5 rounded">Out: {counts.CR}</span>}
                              {Object.values(counts).every(c => c === 0) && <span className="text-[10px] text-muted-foreground">-</span>}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      {fullScreenOtp && (
        <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-white p-4">
          <button
            type="button"
            onClick={() => setFullScreenOtp(null)}
            className="absolute right-4 top-4 rounded-full border border-border bg-background p-3 text-foreground shadow-lg"
            aria-label="Close full screen OTP"
          >
            <X size={24} />
          </button>
          <div className="mb-5 text-center">
            <h2 className={`text-2xl font-black uppercase ${fullScreenOtp === "in" ? "text-emerald-700" : "text-red-700"}`}>
              {fullScreenTitle}
            </h2>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Live OTP refreshes in {refreshLabel}</p>
          </div>
          <div className={`w-[min(94vw,680px)] rounded-[2rem] border-4 bg-white p-8 text-center shadow-2xl ${fullScreenOtp === "in" ? "border-emerald-200" : "border-red-200"}`}>
            <p className="text-sm font-black uppercase tracking-[0.4em] text-muted-foreground">One Time Password</p>
            <div className={`mt-8 rounded-[2rem] border bg-background px-6 py-10 font-mono text-7xl font-black tracking-[0.18em] sm:text-9xl ${fullScreenOtp === "in" ? "text-emerald-700" : "text-red-700"}`}>
              {fullScreenValue}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
