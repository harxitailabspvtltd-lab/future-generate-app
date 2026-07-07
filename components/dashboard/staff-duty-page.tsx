"use client"

import { useEffect, useMemo, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { KeyRound, Clock, CheckCircle2, Smartphone, Loader2, LogIn, LogOut } from "lucide-react"
import { useAuthStore, useHolidayStore, useStaffAttendanceStore, type UserRole } from "@/lib/store"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { validateAttendanceOtpCode } from "@/lib/attendance-qr"

function indiaDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
}

function indiaMonth() {
  return indiaDate().slice(0, 7)
}

function formatTime(timeStr: string | null | undefined) {
  if (!timeStr) return "Pending"
  try {
    if (timeStr.includes("T")) {
      return new Date(timeStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }
    const [h, m] = timeStr.split(":")
    const hour = parseInt(h)
    const ampm = hour >= 12 ? "PM" : "AM"
    const h12 = hour % 12 || 12
    return `${h12}:${m} ${ampm}`
  } catch {
    return timeStr
  }
}

export function StaffDutyPage({ role }: { role: UserRole }) {
  const { user } = useAuthStore()
  const { attendance, fetchAttendance, markCheckIn, markCheckOut, subscribe } = useStaffAttendanceStore()
  const { holidays, fetchHolidays } = useHolidayStore()
  const [currentMonth, setCurrentMonth] = useState(indiaMonth)
  const [activeTab, setActiveTab] = useState("scan")
  const [isProcessing, setIsProcessing] = useState(false)
  const [otpCode, setOtpCode] = useState("")

  useEffect(() => {
    if (!user?.schoolId || !user?.id) return
    fetchAttendance(user.schoolId, user.id, currentMonth)
    const unsubscribe = subscribe(user.schoolId, user.id, currentMonth)
    return unsubscribe
  }, [user?.schoolId, user?.id, currentMonth, fetchAttendance, subscribe])

  useEffect(() => {
    if (activeTab === "history" && user?.schoolId) {
      fetchHolidays(user.schoolId)
    }
  }, [activeTab, user?.schoolId, fetchHolidays])

  const today = indiaDate()
  const todayRecord = attendance.find((a: any) => a.date === today)
  const todayStatus = String(todayRecord?.status || "").toLowerCase()
  const isCheckedIn = todayStatus === "present" || todayStatus === "late"
  const isCheckedOut = todayRecord?.check_out_time

  const processOtp = async (action: "CHECK_IN" | "CHECK_OUT") => {
    if (isProcessing) return
    setIsProcessing(true)

    try {
      if (!user?.schoolId || !user?.id) {
        toast.error("Please login again.")
        return
      }

      const cleanOtp = otpCode.replace(/\D/g, "").slice(0, 6)
      if (!validateAttendanceOtpCode(cleanOtp, action, user.schoolId)) {
        toast.error("Invalid or expired OTP. Use the latest code shown by admin.")
        return
      }

      if (action === "CHECK_IN") {
        if (isCheckedIn) toast.warning("Already checked in.")
        else if (await markCheckIn(user.schoolId, user.id, cleanOtp)) {
          toast.success("Check-In Successful!")
          setOtpCode("")
        }
        else toast.error("Check-In Failed. Record not saved.")
      } else if (action === "CHECK_OUT") {
        if (!isCheckedIn) toast.error("Check-in first.")
        else if (isCheckedOut) toast.warning("Already checked out.")
        else if (await markCheckOut(user.schoolId, user.id, cleanOtp)) {
          toast.success("Check-Out Successful!")
          setOtpCode("")
        }
        else toast.error("Check-Out Failed. Record not saved.")
      }
    } catch {
      toast.error("Error processing OTP.")
    } finally {
      setTimeout(() => setIsProcessing(false), 1000)
    }
  }

  const days = useMemo(() => {
    if (activeTab !== "history") return []
    const [year, month] = currentMonth.split("-").map(Number)
    const daysCount = new Date(year, month, 0).getDate()

    return Array.from({ length: daysCount }, (_, i) => {
      const dayNum = i + 1
      const date = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`
      const d = new Date(year, month - 1, dayNum)
      return {
        date,
        day: dayNum,
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
        isSunday: d.getDay() === 0,
        isToday: date === today,
      }
    })
  }, [activeTab, currentMonth, today])

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, any>()
    attendance.forEach((record: any) => map.set(record.date, record))
    return map
  }, [attendance])

  const holidaysByDate = useMemo(() => {
    const map = new Map<string, any>()
    holidays.forEach((holiday: any) => map.set(holiday.date, holiday))
    return map
  }, [holidays])

  const getStatus = (date: string, isSunday: boolean) => {
    if (isSunday) return { label: "Sunday", color: "bg-blue-100 text-blue-700" }
    const holiday = holidaysByDate.get(date)
    if (holiday?.type === "all") return { label: holiday.title || "Holiday", color: "bg-blue-100 text-blue-700" }
    if (date > today) return { label: "-", color: "bg-secondary/50 text-muted-foreground" }
    const record = attendanceByDate.get(date)
    const status = String(record?.status || "").toLowerCase()
    if (status === "present") return { label: "Present", color: "bg-emerald-100 text-emerald-700" }
    if (status === "late") return { label: "Late", color: "bg-amber-100 text-amber-700" }
    if (status === "leave") return { label: "Leave", color: "bg-amber-100 text-amber-700" }
    return { label: "Absent", color: "bg-red-100 text-red-700" }
  }

  return (
    <DashboardLayout role={role}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">My Duty</h1>
          <p className="text-sm text-muted-foreground font-medium">Daily Attendance Management</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
            <TabsTrigger value="scan">Mark Attendance</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          <TabsContent value="scan">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <div className="space-y-6">
                <Card className="overflow-hidden rounded-3xl border-none bg-primary/5 shadow-none">
                  <CardContent className="flex flex-col items-center justify-center gap-6 p-5 text-center sm:p-8">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary sm:h-24 sm:w-24">
                      <KeyRound size={44} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h2 className="mb-2 text-xl font-black uppercase tracking-tight">Enter Attendance OTP</h2>
                      <p className="text-sm font-medium text-muted-foreground">Enter the live 6 digit code shown by admin.</p>
                    </div>
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="w-full max-w-xs rounded-2xl border bg-background px-5 py-4 text-center font-mono text-3xl font-black tracking-[0.25em] outline-none ring-primary transition-all focus:ring-2"
                    />
                    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={isProcessing || otpCode.length !== 6 || isCheckedIn}
                        onClick={() => processOtp("CHECK_IN")}
                        className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-5 py-4 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />} Check In
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing || otpCode.length !== 6 || !isCheckedIn || !!isCheckedOut}
                        onClick={() => processOtp("CHECK_OUT")}
                        className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-blue-600 px-5 py-4 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="animate-spin" size={18} /> : <LogOut size={18} />} Check Out
                      </button>
                    </div>
                  </CardContent>
                </Card>

                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-[12px] font-medium leading-relaxed text-amber-900 sm:p-6">
                  <p className="mb-2 flex items-center gap-2 font-black uppercase tracking-tight">
                    <Smartphone size={14} /> Instructions:
                  </p>
                  <ol className="list-decimal space-y-2 pl-4 opacity-90">
                    <li>Admin screen par dikh raha latest OTP enter karein.</li>
                    <li>OTP har 2 minutes me refresh hota hai.</li>
                    <li>Check-Out se pehle Check-In hona zaroori hai.</li>
                  </ol>
                </div>
              </div>

              <div className="space-y-6">
                <Card className={isCheckedIn ? "rounded-3xl border-2 border-emerald-200 bg-emerald-50 shadow-none" : "rounded-3xl border-none bg-secondary/30 shadow-none"}>
                  <CardContent className="flex items-center justify-between p-6">
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Check-In Status</p>
                      <h3 className={`text-2xl font-black ${isCheckedIn ? "text-emerald-700" : "text-muted-foreground"}`}>
                        {todayRecord?.check_in_time ? formatTime(todayRecord.check_in_time) : isCheckedIn ? "Checked In" : "Pending"}
                      </h3>
                    </div>
                    <div className={`rounded-2xl p-4 ${isCheckedIn ? "bg-emerald-200 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      {isCheckedIn ? <CheckCircle2 size={32} /> : <Clock size={32} />}
                    </div>
                  </CardContent>
                </Card>

                <Card className={isCheckedOut ? "rounded-3xl border-2 border-blue-200 bg-blue-50 shadow-none" : "rounded-3xl border-none bg-secondary/30 shadow-none"}>
                  <CardContent className="flex items-center justify-between p-6">
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Check-Out Status</p>
                      <h3 className={`text-2xl font-black ${isCheckedOut ? "text-blue-700" : "text-muted-foreground"}`}>
                        {formatTime(todayRecord?.check_out_time)}
                      </h3>
                    </div>
                    <div className={`rounded-2xl p-4 ${isCheckedOut ? "bg-blue-200 text-blue-700" : "bg-muted text-muted-foreground"}`}>
                      {isCheckedOut ? <CheckCircle2 size={32} /> : <Clock size={32} />}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="history">
            <Card className="rounded-3xl border-none bg-secondary/10 shadow-none">
              <CardHeader className="flex flex-row items-center justify-between border-b border-white/10 px-6 pb-4">
                <CardTitle className="text-lg font-black uppercase tracking-tight">Attendance Record</CardTitle>
                <input
                  type="month"
                  value={currentMonth}
                  onChange={(e) => setCurrentMonth(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-sm font-bold outline-none transition-all focus:ring-2 ring-primary"
                />
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
                  {days.map((day) => {
                    const status = getStatus(day.date, day.isSunday)
                    return (
                      <div key={day.date} className={`flex flex-col gap-3 rounded-2xl border bg-background p-4 ${day.isToday ? "ring-2 ring-primary ring-offset-4" : ""}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-muted-foreground">{day.weekday}</span>
                          <span className="text-lg font-black">{day.day}</span>
                        </div>
                        <div className={`rounded-xl px-2 py-1.5 text-center text-[10px] font-black uppercase ${status.color}`}>
                          {status.label}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {isProcessing ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-[10px] font-black uppercase tracking-widest text-primary">Saving Attendance...</p>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  )
}
