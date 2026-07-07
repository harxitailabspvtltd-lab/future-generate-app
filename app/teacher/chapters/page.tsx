"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  BookOpen, Plus, Loader2, CheckCircle2, Clock, AlertCircle, 
  ChevronRight, Layout, ListChecks, Save, Trash2, Info, Filter
} from "lucide-react"
import { useSyllabusStore, useAuthStore, useClassStore, useTimetableStore } from "@/lib/store"
import { toast } from "sonner"

const statusColors: Record<string, string> = {
  'Pending': 'bg-slate-100 text-slate-600 border-slate-200',
  'In Progress': 'bg-orange-100 text-orange-700 border-orange-200',
  'Completed': 'bg-emerald-100 text-emerald-700 border-emerald-200'
}

export default function TeacherChaptersPage() {
  const { user } = useAuthStore()
  const { chapters, isLoading, fetchChapters, addChapter, updateChapterStatus, subscribe } = useSyllabusStore()
  const { entries, fetchTimetable } = useTimetableStore()
  const { classes, fetchClasses } = useClassStore()

  const [selectedClassId, setSelectedClassId] = useState<string>("")
  const [selectedSubject, setSelectedSubject] = useState<string>("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [newChapterName, setNewChapterName] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // 1. Initial Load: Classes and All Chapters
  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClasses(user.schoolId)
      fetchChapters(user.schoolId, user.id)
      const unsub = subscribe(user.schoolId, user.id)
      return () => unsub()
    }
  }, [user])

  // 2. Fetch Timetable for the selected class to find assigned subjects
  useEffect(() => {
    if (user?.schoolId && selectedClassId) {
      fetchTimetable(user.schoolId, selectedClassId)
    }
  }, [selectedClassId, user])

  // 3. Extract unique subjects assigned to THIS teacher from the timetable
  const assignedSubjects = Array.from(new Set(
    entries
      .filter(e => e.teacher_id === user?.id)
      .map(e => e.subject)
  ))

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedClassId || !selectedSubject || !newChapterName) {
      toast.error("Please select class, subject and enter chapter name")
      return
    }

    setIsSubmitting(true)
    const success = await addChapter({
      school_id: user.schoolId,
      teacher_id: user.id,
      class_id: selectedClassId,
      subject: selectedSubject,
      chapter_name: newChapterName,
      status: 'Pending'
    })

    if (success) {
      toast.success("Chapter added to syllabus")
      setNewChapterName("")
      setShowAddModal(false)
      fetchChapters(user.schoolId, user.id, selectedClassId, selectedSubject)
    } else {
      toast.error("Failed to add chapter")
    }
    setIsSubmitting(false)
  }

  const handleStatusUpdate = async (chapterId: string, status: any) => {
    const success = await updateChapterStatus(chapterId, status)
    if (success) {
      toast.success(`Status updated to ${status}`)
    } else {
      toast.error("Update failed")
    }
  }

  const filteredChapters = chapters.filter(c => 
    (!selectedClassId || c.class_id === selectedClassId) && 
    (!selectedSubject || c.subject === selectedSubject)
  )

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Syllabus & Chapters</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Track your progress for assigned classes and subjects</p>
          </div>
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase tracking-widest hover:opacity-90 shadow-lg active:scale-95 transition-all"
          >
            <Plus size={18} strokeWidth={3} /> Add Chapter
          </button>
        </div>

        {/* Filters Area */}
        <Card className="border-border/50 bg-muted/20">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row items-end gap-4">
              <div className="flex-1 space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground ml-1 flex items-center gap-1.5">
                  <Filter size={10} /> Select Class
                </label>
                <select 
                  value={selectedClassId} 
                  onChange={e => { setSelectedClassId(e.target.value); setSelectedSubject(""); }}
                  className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer"
                >
                  <option value="">All My Classes</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                </select>
              </div>

              <div className="flex-1 space-y-1.5">
                <label className="text-[10px] font-black uppercase text-muted-foreground ml-1 flex items-center gap-1.5">
                  <BookOpen size={10} /> Select Subject
                </label>
                <select 
                  disabled={!selectedClassId}
                  value={selectedSubject} 
                  onChange={e => setSelectedSubject(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer disabled:opacity-50"
                >
                  <option value="">All Subjects</option>
                  {assignedSubjects.map((s: any) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <button 
                onClick={() => { setSelectedClassId(""); setSelectedSubject(""); }}
                className="px-4 py-2.5 text-xs font-black uppercase text-muted-foreground hover:text-primary transition-colors"
              >
                Reset
              </button>
            </div>
            {!selectedClassId && (
              <p className="mt-3 text-[10px] text-muted-foreground font-medium flex items-center gap-1 px-1 italic">
                <Info size={10} /> Select a class first to see your assigned subjects from the timetable.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Chapters List */}
        <div className="grid grid-cols-1 gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <Loader2 className="animate-spin text-primary" size={40} />
              <p className="text-xs font-bold text-muted-foreground uppercase">Syncing Syllabus Data...</p>
            </div>
          ) : filteredChapters.length === 0 ? (
            <div className="py-24 flex flex-col items-center justify-center border-2 border-dashed rounded-3xl opacity-30 text-center">
               <Layout size={64} className="mb-4" />
               <div className="max-w-xs">
                 <p className="font-black uppercase tracking-widest text-lg">No Chapters Found</p>
                 <p className="text-sm font-medium">Add chapters to start tracking your teaching progress for this session.</p>
               </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredChapters.map((chapter) => (
                <Card key={chapter.id} className="group hover:border-primary/50 transition-all overflow-hidden shadow-sm">
                  <div className={`h-1.5 w-full ${
                    chapter.status === 'Completed' ? 'bg-emerald-500' : 
                    chapter.status === 'In Progress' ? 'bg-orange-500' : 'bg-slate-300'
                  }`} />
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <CardTitle className="text-lg font-black uppercase tracking-tight text-foreground">{chapter.chapter_name}</CardTitle>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-bold text-primary uppercase bg-primary/5 px-2 py-0.5 rounded border border-primary/10">
                            {chapter.subject}
                          </span>
                          <span className="text-[10px] font-bold text-muted-foreground uppercase bg-secondary px-2 py-0.5 rounded">
                            {classes.find(c => c.id === chapter.class_id)?.name}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">Update Progress</label>
                      <div className="grid grid-cols-3 gap-1">
                        {(['Pending', 'In Progress', 'Completed'] as const).map((status) => (
                          <button
                            key={status}
                            onClick={() => handleStatusUpdate(chapter.id, status)}
                            className={`py-2 rounded-lg text-[9px] font-black uppercase border transition-all ${
                              chapter.status === status 
                              ? statusColors[status] + ' shadow-sm' 
                              : 'bg-card text-muted-foreground hover:bg-secondary border-border'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Add Chapter Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="bg-primary/5 border-b flex flex-row items-center justify-between pb-4">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">Add New Chapter</CardTitle>
                  <CardDescription className="text-xs font-bold uppercase text-primary/60">Expansion of current syllabus</CardDescription>
                </div>
                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors"><Plus className="rotate-45" size={20} /></button>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleAddChapter} className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Target Class</label>
                      <select 
                        required 
                        value={selectedClassId} 
                        onChange={e => setSelectedClassId(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none"
                      >
                        <option value="">Choose...</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Subject</label>
                      <select 
                        required 
                        disabled={!selectedClassId}
                        value={selectedSubject} 
                        onChange={e => setSelectedSubject(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none"
                      >
                        <option value="">Choose...</option>
                        {assignedSubjects.map((s: any) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Chapter Name / Title</label>
                    <input 
                      required 
                      type="text" 
                      placeholder="e.g. Newton's Laws of Motion" 
                      value={newChapterName} 
                      onChange={e => setNewChapterName(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <button 
                    disabled={isSubmitting}
                    className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black uppercase tracking-widest shadow-xl shadow-primary/25 hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle2 size={20} />}
                    Create & Sync Chapter
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
