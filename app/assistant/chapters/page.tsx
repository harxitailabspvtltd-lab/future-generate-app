"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  BookOpen, Loader2, Layout, Info, Filter, Clock
} from "lucide-react"
import { useSyllabusStore, useAuthStore, useClassStore, useTimetableStore } from "@/lib/store"

const statusColors: Record<string, string> = {
  'Pending': 'bg-slate-100 text-slate-600 border-slate-200',
  'In Progress': 'bg-orange-100 text-orange-700 border-orange-200',
  'Completed': 'bg-emerald-100 text-emerald-700 border-emerald-200'
}

export default function AssistantChaptersPage() {
  const { user } = useAuthStore()
  const { chapters, isLoading, fetchChapters, subscribe } = useSyllabusStore()
  const { entries, fetchTimetable } = useTimetableStore()
  const { classes, fetchClasses } = useClassStore()

  const [selectedSubject, setSelectedSubject] = useState<string>("")

  const assignedClassId = user?.assignments?.find(a => a.role_type === 'assistant')?.target_id
  const myClass = classes.find((c: any) => c.id === assignedClassId)

  // 1. Initial Load
  useEffect(() => {
    if (user?.schoolId && assignedClassId) {
      fetchClasses(user.schoolId)
      fetchChapters(user.schoolId, null, assignedClassId)
      const unsub = subscribe(user.schoolId, null, assignedClassId)
      return () => unsub()
    }
  }, [user, assignedClassId, fetchClasses, fetchChapters, subscribe])

  // 2. Fetch Timetable for the assigned class
  useEffect(() => {
    if (user?.schoolId && assignedClassId) {
      fetchTimetable(user.schoolId, assignedClassId)
    }
  }, [assignedClassId, user, fetchTimetable])

  // 3. Extract unique subjects for this class from the timetable
  const classSubjects = Array.from(new Set(
    entries.map(e => e.subject)
  ))

  const filteredChapters = chapters.filter(c => 
    c.class_id === assignedClassId && 
    (!selectedSubject || c.subject === selectedSubject)
  )

  return (
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
              <Layout className="text-primary" /> Class Syllabus
            </h1>
            <p className="text-sm text-muted-foreground font-medium italic">Track curriculum progress for {myClass ? `${myClass.name}-${myClass.section}` : 'assigned class'} (Read Only)</p>
          </div>
        </div>

        {/* Filters Area */}
        <Card className="border-none shadow-sm bg-muted/20 overflow-hidden">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-end gap-4">
              <div className="flex-1 space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground ml-1 flex items-center gap-1.5">
                  <BookOpen size={10} /> Filter by Subject
                </label>
                <select 
                  value={selectedSubject} 
                  onChange={e => setSelectedSubject(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all appearance-none cursor-pointer"
                >
                  <option value="">All Subjects</option>
                  {classSubjects.map((s: any) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <button 
                onClick={() => setSelectedSubject("")}
                className="px-6 py-3 text-xs font-black uppercase text-muted-foreground hover:text-primary transition-colors"
              >
                Clear Filter
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Chapters List */}
        <div className="grid grid-cols-1 gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <Loader2 className="animate-spin text-primary" size={40} />
              <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Syncing Syllabus...</p>
            </div>
          ) : filteredChapters.length === 0 ? (
            <div className="py-24 flex flex-col items-center justify-center border-2 border-dashed rounded-3xl opacity-30 text-center bg-card">
               <Layout size={64} className="mb-4 text-primary" />
               <div className="max-w-xs">
                 <p className="font-black uppercase tracking-widest text-lg">No Chapters Found</p>
                 <p className="text-xs font-medium mt-1">Teaching progress will appear here once updated by the primary teacher.</p>
               </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredChapters.map((chapter) => (
                <Card key={chapter.id} className="group hover:border-primary/50 transition-all overflow-hidden shadow-sm border-2 border-border/40">
                  <div className={`h-1.5 w-full ${
                    chapter.status === 'Completed' ? 'bg-emerald-500' : 
                    chapter.status === 'In Progress' ? 'bg-orange-500' : 'bg-slate-300'
                  }`} />
                  <CardHeader className="pb-3 px-6 pt-6">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <CardTitle className="text-lg font-black uppercase tracking-tight text-foreground line-clamp-2">{chapter.chapter_name}</CardTitle>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-[9px] font-black text-primary uppercase bg-primary/5 px-2 py-1 rounded-lg border border-primary/10 tracking-wider">
                            {chapter.subject}
                          </span>
                          <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-lg border-2 ${statusColors[chapter.status]}`}>
                            {chapter.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="px-6 pb-6 pt-2 border-t border-dashed">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock size={12} />
                      <p className="text-[10px] font-bold uppercase tracking-widest">Last Updated: {new Date(chapter.updated_at || chapter.created_at).toLocaleDateString()}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
