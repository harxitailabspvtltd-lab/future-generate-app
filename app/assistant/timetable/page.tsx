"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Clock, BookOpen, User, Loader2 } from "lucide-react"
import { useAuthStore, useTimetableStore, useAssignmentStore } from "@/lib/store"

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export default function AssistantTimetablePage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses } = useAssignmentStore()
  const { entries, isLoading, fetchTimetable } = useTimetableStore()
  const [activeDay, setActiveDay] = useState(DAYS[new Date().getDay() - 1] || "Monday")

  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id
  const assignedClass = classes.find((c: any) => c.id === assignedClassId)

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses(user.schoolId)
    }
  }, [user?.schoolId, fetchClasses])

  useEffect(() => {
    if (user?.schoolId && assignedClassId) {
      fetchTimetable(user.schoolId, assignedClassId)
    }
  }, [user, assignedClassId, fetchTimetable])

  const dayEntries = entries.filter((e: any) => e.day_of_week === activeDay).sort((a: any, b: any) => a.period_number - b.period_number)

  return (
    <DashboardLayout role="assistant">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Class Timetable</h1>
            <p className="text-sm text-muted-foreground font-medium italic">
              {assignedClass ? `Monitoring: ${assignedClass.name}-${assignedClass.section}` : 'Loading assignment...'}
            </p>
          </div>
          <div className="flex bg-secondary/50 p-1 rounded-xl overflow-x-auto no-scrollbar">
            {DAYS.map((day) => (
              <button
                key={day}
                onClick={() => setActiveDay(day)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                  activeDay === day ? "bg-primary text-primary-foreground shadow-lg" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-20 text-center">
            <Loader2 className="animate-spin mx-auto text-primary" size={32} />
            <p className="mt-4 text-sm font-bold text-muted-foreground">Fetching class schedule...</p>
          </div>
        ) : dayEntries.length === 0 ? (
          <div className="py-20 text-center border-2 border-dashed rounded-3xl">
            <Calendar size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
            <p className="text-muted-foreground font-bold italic">No periods scheduled for {activeDay}.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {dayEntries.map((entry: any) => (
              <Card key={entry.id} className="border-2 border-border/40 hover:border-primary/40 transition-all group">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all">
                      <BookOpen size={24} />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-secondary text-[10px] font-black uppercase tracking-widest">
                      Period {entry.period_number}
                    </span>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-black leading-tight uppercase tracking-tight">{entry.subject}</h3>
                      <div className="flex items-center gap-2 text-muted-foreground mt-1">
                        <User size={14} className="text-primary/60" />
                        <p className="text-[10px] font-bold uppercase tracking-widest">{entry.profiles?.full_name || 'N/A'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-secondary/30 rounded-xl">
                      <Clock size={16} className="text-primary" />
                      <div>
                        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest leading-none">Time Slot</p>
                        <p className="text-xs font-black mt-1">
                          {entry.start_time?.slice(0, 5)} - {entry.end_time?.slice(0, 5)}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
