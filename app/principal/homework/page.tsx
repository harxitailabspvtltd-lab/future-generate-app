"use client"

import { useEffect, useState, type ReactNode } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BookOpen, CheckCircle2, Clock, Eye, FileText, Loader2, Search, X } from "lucide-react"
import { useAuthStore, useClassStore, useHomeworkStore, useSyllabusStore } from "@/lib/store"

type ViewMode = 'homework' | 'chapters' | 'copy_check'

export default function PrincipalHomeworkPage() {
  const { user } = useAuthStore()
  const { classes, fetchClasses } = useClassStore()
  const { chapters, fetchChapters, subscribe: subscribeSyllabus } = useSyllabusStore()
  const { homeworks, submissions, isLoading, fetchSchoolHomework, fetchHomeworkRoster, subscribe: subscribeHomework } = useHomeworkStore()

  const [viewMode, setViewMode] = useState<ViewMode>('homework')
  const [selectedClass, setSelectedClass] = useState('all')
  const [selectedDate, setSelectedDate] = useState('')
  const [search, setSearch] = useState('')
  const [selectedHomework, setSelectedHomework] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    if (!user?.schoolId) return
    fetchClasses(user.schoolId)
    fetchSchoolHomework(user.schoolId)
    fetchChapters(user.schoolId, null, null)
    const unsubscribeHomework = subscribeHomework(user.schoolId)
    const unsubscribeSyllabus = subscribeSyllabus(user.schoolId, null, null)
    return () => {
      unsubscribeHomework()
      unsubscribeSyllabus()
    }
  }, [user?.schoolId, fetchClasses, fetchSchoolHomework, fetchChapters, subscribeHomework, subscribeSyllabus])

  const openCopyDetails = async (homework: any) => {
    if (!user?.schoolId) return
    setSelectedHomework(homework)
    setDetailLoading(true)
    await fetchHomeworkRoster(user.schoolId, homework.id, homework.class_id)
    setDetailLoading(false)
  }

  const normalizedSearch = search.trim().toLowerCase()
  const filteredHomework = homeworks.filter((homework: any) => {
    const classMatches = selectedClass === 'all' || homework.class_id === selectedClass
    const dateMatches = !selectedDate || homework.due_date === selectedDate || String(homework.created_at || '').slice(0, 10) === selectedDate
    const searchMatches = !normalizedSearch || [homework.title, homework.subject, homework.profiles?.full_name, homework.chapters?.chapter_name]
      .some((value) => String(value || '').toLowerCase().includes(normalizedSearch))
    const copyMatches = viewMode !== 'copy_check' || Boolean(homework.due_date)
    return classMatches && dateMatches && searchMatches && copyMatches
  })

  const homeworkByClass = classes
    .map((schoolClass: any) => ({
      schoolClass,
      items: filteredHomework.filter((homework: any) => homework.class_id === schoolClass.id)
    }))
    .filter((group: any) => group.items.length > 0)

  const filteredChapters = chapters.filter((chapter: any) => {
    const classMatches = selectedClass === 'all' || chapter.class_id === selectedClass
    const searchMatches = !normalizedSearch || [chapter.chapter_name, chapter.subject, chapter.profiles?.full_name]
      .some((value) => String(value || '').toLowerCase().includes(normalizedSearch))
    return classMatches && searchMatches
  })

  const chaptersByClass = classes
    .map((schoolClass: any) => ({
      schoolClass,
      items: filteredChapters.filter((chapter: any) => chapter.class_id === schoolClass.id)
    }))
    .filter((group: any) => group.items.length > 0)

  const checkedCount = submissions.filter((submission: any) => submission.status === 'Checked').length
  const uncheckedCount = submissions.length - checkedCount
  const completedChapters = chapters.filter((chapter: any) => chapter.status === 'Completed').length

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Academic Process Monitor</h1>
          <p className="text-sm text-muted-foreground font-medium">Class-wise chapter progress, homework and copy-check status from the live database</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard label="Homework Given" value={homeworks.length} icon={<BookOpen size={22} />} color="blue" />
          <StatCard label="Chapters Completed" value={`${completedChapters}/${chapters.length}`} icon={<CheckCircle2 size={22} />} color="emerald" />
          <StatCard label="Copy Check Finalized" value={homeworks.filter((item: any) => item.copy_check_finalized).length} icon={<FileText size={22} />} color="violet" />
          <StatCard label="Pending Copy Check" value={homeworks.filter((item: any) => !item.copy_check_finalized).length} icon={<Clock size={22} />} color="amber" />
        </div>

        <div className="flex overflow-x-auto border-b bg-card rounded-t-2xl">
          {[
            { id: 'homework', label: 'Homework by Class' },
            { id: 'chapters', label: 'Chapter Progress' },
            { id: 'copy_check', label: 'Copy Check' }
          ].map((tab) => (
            <button key={tab.id} onClick={() => setViewMode(tab.id as ViewMode)} className={`px-6 py-4 text-xs font-black uppercase border-b-2 whitespace-nowrap ${viewMode === tab.id ? 'border-primary text-primary bg-primary/5' : 'border-transparent text-muted-foreground'}`}>{tab.label}</button>
          ))}
        </div>

        <Card className="border-none shadow-sm">
          <CardContent className="p-4 grid grid-cols-1 md:grid-cols-[1fr_220px_190px] gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-background text-sm font-bold" placeholder="Search homework, subject, chapter or teacher..." />
            </div>
            <select value={selectedClass} onChange={(event) => setSelectedClass(event.target.value)} className="px-4 py-2.5 rounded-xl border bg-background text-sm font-bold">
              <option value="all">All Classes</option>
              {classes.map((schoolClass: any) => <option key={schoolClass.id} value={schoolClass.id}>{schoolClass.name}-{schoolClass.section}</option>)}
            </select>
            {viewMode !== 'chapters' ? <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="px-4 py-2.5 rounded-xl border bg-background text-sm font-bold" /> : <div />}
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="py-24"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
        ) : viewMode === 'chapters' ? (
          <ClassGroups groups={chaptersByClass} emptyText="No chapter progress found">
            {(chapter: any) => (
              <div key={chapter.id} className="p-4 rounded-xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div><p className="font-black uppercase text-sm">{chapter.chapter_name}</p><p className="text-[10px] font-bold text-muted-foreground uppercase">{chapter.subject} • {chapter.profiles?.full_name || 'Teacher'}</p></div>
                <StatusBadge status={chapter.status || 'Pending'} />
              </div>
            )}
          </ClassGroups>
        ) : (
          <ClassGroups groups={homeworkByClass} emptyText="No homework found for selected filters">
            {(homework: any) => (
              <div key={homework.id} className="p-4 rounded-xl border bg-card grid grid-cols-1 md:grid-cols-[1fr_170px_160px_110px] gap-4 items-center">
                <div><p className="font-black uppercase text-sm">{homework.title}</p><p className="text-[10px] font-bold text-muted-foreground uppercase">{homework.subject} • {homework.chapters?.chapter_name || 'No chapter'} • {homework.profiles?.full_name || 'Teacher'}</p></div>
                <div className="text-xs font-bold"><p className="text-[9px] text-muted-foreground uppercase">Assigned</p>{new Date(homework.created_at).toLocaleDateString()}</div>
                <div className="text-xs font-bold"><p className="text-[9px] text-muted-foreground uppercase">Due Date</p>{homework.due_date ? new Date(homework.due_date).toLocaleDateString() : 'Not set'}</div>
                <button onClick={() => openCopyDetails(homework)} className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary/10 text-primary text-[10px] font-black uppercase"><Eye size={14} /> Students</button>
              </div>
            )}
          </ClassGroups>
        )}

        {selectedHomework && (
          <div className="fixed inset-0 z-[70] flex justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-3xl h-full bg-card border-l shadow-2xl flex flex-col">
              <div className="p-6 border-b flex items-center justify-between">
                <div><h2 className="text-xl font-black uppercase">{selectedHomework.title}</h2><p className="text-xs font-bold text-muted-foreground uppercase">{selectedHomework.subject} • Complete class roster</p></div>
                <button onClick={() => setSelectedHomework(null)} className="p-2 rounded-lg hover:bg-muted"><X size={22} /></button>
              </div>
              <div className="p-5 grid grid-cols-2 gap-4 border-b">
                <div className="p-4 rounded-xl bg-emerald-50"><p className="text-2xl font-black text-emerald-700">{checkedCount}</p><p className="text-[10px] font-black uppercase text-emerald-800">Copies Checked</p></div>
                <div className="p-4 rounded-xl bg-amber-50"><p className="text-2xl font-black text-amber-700">{uncheckedCount}</p><p className="text-[10px] font-black uppercase text-amber-800">Not Checked</p></div>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {detailLoading ? <Loader2 className="animate-spin mx-auto mt-20 text-primary" /> : submissions.map((submission: any) => (
                  <div key={submission.student_id} className="p-4 rounded-xl border flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3"><div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black">{submission.student_name?.[0]}</div><div><p className="font-black uppercase text-sm">{submission.student_name}</p><p className="text-[9px] font-bold text-muted-foreground uppercase">Roll: {submission.roll_number || 'N/A'}{submission.reason ? ` • ${submission.reason}` : ''}</p></div></div>
                    <StatusBadge status={submission.status === 'Checked' ? 'Checked' : 'Unchecked'} />
                  </div>
                ))}
                {!detailLoading && submissions.length === 0 && <p className="py-16 text-center text-sm font-bold text-muted-foreground">No students found in this class.</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function ClassGroups({ groups, emptyText, children }: { groups: any[]; emptyText: string; children: (item: any) => ReactNode }) {
  if (groups.length === 0) return <div className="py-20 text-center text-muted-foreground font-bold uppercase tracking-widest">{emptyText}</div>
  return <div className="space-y-6">{groups.map(({ schoolClass, items }) => <Card key={schoolClass.id} className="border-none shadow-sm overflow-hidden"><CardHeader className="bg-primary/5 border-b"><CardTitle className="text-sm font-black uppercase">Class {schoolClass.name}-{schoolClass.section} <span className="ml-2 text-[10px] text-muted-foreground">({items.length})</span></CardTitle></CardHeader><CardContent className="p-4 space-y-3">{items.map(children)}</CardContent></Card>)}</div>
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase()
  const color = normalized === 'checked' || normalized === 'completed' ? 'bg-emerald-100 text-emerald-700' : normalized === 'in progress' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
  return <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase whitespace-nowrap ${color}`}>{status}</span>
}

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: ReactNode; color: string }) {
  const styles: Record<string, string> = { blue: 'bg-blue-50 text-blue-700', emerald: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700', amber: 'bg-amber-50 text-amber-700' }
  return <Card className={`border-none shadow-sm ${styles[color]}`}><CardContent className="p-5 flex items-center gap-4"><div className="p-3 rounded-xl bg-white/60">{icon}</div><div><p className="text-2xl font-black">{value}</p><p className="text-[9px] font-black uppercase tracking-widest">{label}</p></div></CardContent></Card>
}
