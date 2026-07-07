"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Clock, MapPin, Users, BookOpen, Coffee, Loader2, Info } from "lucide-react"
import { useTimetableStore, useAuthStore, useClassStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export default function TeacherTimetablePage() {
  const { user } = useAuthStore()
  const { entries, isLoading, fetchTimetable, subscribe } = useTimetableStore()
  const [selectedDay, setSelectedDay] = useState(new Date().toLocaleDateString('en-US', { weekday: 'long' }))
  const [teacherEntries, setTeacherEntries] = useState<any[]>([])

  useEffect(() => {
    async function getTeacherSchedule() {
      if (!user?.schoolId || !user?.id) return
      
      const { data, error } = await supabase
        .from('timetables')
        .select(`
          *,
          classes:class_id (name, section),
          assistant:assistant_id (full_name)
        `)
        .eq('school_id', user.schoolId)
        .eq('teacher_id', user.id)

      if (!error && data) {
        setTeacherEntries(data)
      }
    }

    getTeacherSchedule()
    
    if (user?.schoolId) {
      const channel = supabase
        .channel('teacher-schedule-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'timetables', filter: `school_id=eq.${user.schoolId}` }, () => {
          getTeacherSchedule()
        })
        .subscribe()
      return () => { supabase.removeChannel(channel) }
    }
  }, [user])

  const getTimeForPeriod = (periodNum: number) => {
    if (!user) return { display: "" }
    const [startH, startM] = (user.schoolStartTime || "08:00:00").split(':').map(Number)
    const periodDuration = user.periodDuration || 45
    const lunchDuration = user.lunchDuration || 30
    const periodCount = user.periodsPerDay || 8
    const lunchAfter = Math.ceil(periodCount / 2)
    
    let totalMinutesPassed = 0
    for (let i = 1; i < periodNum; i++) {
      totalMinutesPassed += periodDuration
      if (i === lunchAfter) totalMinutesPassed += lunchDuration
    }

    const periodStartTotal = (startH * 60) + startM + totalMinutesPassed
    const periodEndTotal = periodStartTotal + periodDuration

    const formatTime = (totalMin: number) => {
      const h = Math.floor(totalMin / 60) % 24
      const m = totalMin % 60
      const ampm = h >= 12 ? 'PM' : 'AM'
      const displayH = h % 12 || 12
      return `${displayH.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`
    }

    return {
      display: `${formatTime(periodStartTotal)} - ${formatTime(periodEndTotal)}`,
      isLunchNext: periodNum === lunchAfter,
      lunchDisplay: periodNum === lunchAfter ? `${formatTime(periodEndTotal)} - ${formatTime(periodEndTotal + lunchDuration)}` : null
    }
  }

  const dayEntries = teacherEntries.filter(e => e.day_of_week === selectedDay).sort((a, b) => a.period_number - b.period_number)
  const lunchAfter = Math.ceil((user?.periodsPerDay || 8) / 2)

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Teacher Time Table</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Your assigned lectures and schedule rules</p>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-2 md:pb-0">
            {DAYS.map(day => (
              <button 
                key={day} 
                onClick={() => setSelectedDay(day)}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all border ${
                  selectedDay === day 
                  ? "bg-primary border-primary text-primary-foreground shadow-lg" 
                  : "bg-card border-border text-muted-foreground hover:border-primary/50"
                }`}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <Loader2 className="animate-spin text-primary" size={40} />
              <p className="text-xs font-bold text-muted-foreground uppercase">Loading your schedule...</p>
            </div>
          ) : dayEntries.length === 0 ? (
            <Card className="border-dashed py-20">
              <CardContent className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center text-muted-foreground"><Calendar size={32} /></div>
                <div className="text-center">
                  <h3 className="font-bold text-lg">No Lectures on {selectedDay}</h3>
                  <p className="text-sm text-muted-foreground">You don't have any assigned periods for this day.</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {dayEntries.map((item, idx) => {
                const times = getTimeForPeriod(item.period_number)
                return (
                  <div key={item.id} className="space-y-4">
                    <Card className="border-l-4 border-l-primary group hover:shadow-xl transition-all duration-300">
                      <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-6">
                          <div className="flex flex-col items-center justify-center bg-primary/10 w-16 h-16 rounded-2xl border border-primary/20">
                            <span className="text-[10px] uppercase font-black text-primary/60">Period</span>
                            <span className="text-2xl font-black text-primary">#{item.period_number}</span>
                          </div>
                          
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-black text-xl text-foreground">{item.subject}</h4>
                              <span className="px-2 py-0.5 bg-secondary text-secondary-foreground rounded text-[10px] font-black uppercase">
                                {item.classes?.name}{item.classes?.section ? `-${item.classes?.section}` : ""}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-muted-foreground/70">
                              <div className="flex items-center gap-1.5">
                                <Clock size={14} className="text-primary" />
                                {times.display}
                              </div>
                              {item.assistant?.full_name && (
                                <div className="flex items-center gap-1.5">
                                  <Users size={14} className="text-primary" />
                                  Asst: {item.assistant.full_name}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        </CardContent>
                        </Card>
                    {times.isLunchNext && (
                      <div className="flex items-center gap-4 py-2">
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-orange-200 to-transparent" />
                        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 border border-orange-100 text-orange-700">
                          <Coffee size={14} />
                          <span className="text-[10px] font-black uppercase tracking-[0.2em]">Lunch Break ({times.lunchDisplay})</span>
                        </div>
                        <div className="h-px flex-1 bg-gradient-to-r from-orange-200 via-orange-200 to-transparent" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
