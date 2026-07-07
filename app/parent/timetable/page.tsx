"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Clock, MapPin, Loader2, BookOpen } from "lucide-react"
import { useTimetableStore, useAuthStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function StudentTimetablePage() {
  const { user } = useAuthStore()
  const { entries, isLoading: loadingTimetable, fetchTimetable, subscribe: subscribeTimetable } = useTimetableStore()

  const [classId, setClassId] = useState<string | null>(null)

  const targetStudentId = user?.selectedStudentId || user?.id

  useEffect(() => {
    async function loadData() {
      if (!user?.schoolId || !targetStudentId) return

      const { data: stud } = await supabase.from('students').select('class_id').eq('id', targetStudentId).maybeSingle()
      if (stud?.class_id) {
        setClassId(stud.class_id)
        fetchTimetable(user.schoolId, stud.class_id)
      }
    }
    loadData()
  }, [user?.schoolId, targetStudentId])

  const periods = Array.from({ length: user?.periodsPerDay || 8 }, (_, i) => i + 1)

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Class Timetable</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Your child's daily academic schedule</p>
          </div>
        </div>

        <div className="space-y-4 animate-in fade-in duration-300">
           <div className="overflow-x-auto rounded-2xl border shadow-sm bg-card">
              <table className="w-full text-xs text-left border-collapse">
                 <thead className="bg-muted/50 border-b">
                    <tr>
                       <th className="p-4 font-black uppercase text-muted-foreground">Period</th>
                       {DAYS.map(day => <th key={day} className="p-4 font-black uppercase text-muted-foreground text-center">{day}</th>)}
                    </tr>
                 </thead>
                 <tbody>
                    {periods.map(period => (
                       <tr key={period} className="border-b last:border-0">
                          <td className="p-4 font-black bg-muted/20 w-20 text-center">P{period}</td>
                          {DAYS.map(day => {
                             const entry = entries.find((e: any) => e.day_of_week === day && e.period_number === period)
                             return (
                                <td key={day} className="p-2 min-w-[120px]">
                                   {entry ? (
                                      <div className="p-3 rounded-xl bg-primary/5 border border-primary/10 space-y-1">
                                         <p className="font-black text-primary uppercase tracking-tighter truncate">{entry.subject}</p>
                                         <p className="text-[9px] font-bold text-muted-foreground truncate">{entry.profiles?.full_name}</p>
                                         <p className="text-[8px] font-black uppercase text-indigo-600">{entry.rooms?.room_name || "Room N/A"}</p>
                                      </div>
                                   ) : (
                                      <div className="h-16 rounded-xl border border-dashed border-border/20" />
                                   )}
                                </td>
                             )
                          })}
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
