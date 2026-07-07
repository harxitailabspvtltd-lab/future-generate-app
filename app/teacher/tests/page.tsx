"use client"

import { useState, useEffect, useMemo } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ClipboardCheck, Plus, Save, Trash2, Calendar as CalIcon, BookOpen, Loader2, Target, CheckCircle2, User, Award, ListChecks, Globe } from "lucide-react"
import { useAssessmentStore, useClassStore, useAuthStore, useStudentStore, useSessionStore, useSyllabusStore, useTimetableStore } from "@/lib/store"
import { toast } from "sonner"

export default function TeacherTestsPage() {
  const { user } = useAuthStore()
  const { assessments, results, isLoading, fetchAssessments, fetchResults, createAssessment, submitResults, publishResults, subscribe } = useAssessmentStore()
  const { classes, fetchClasses } = useClassStore()
  const { entries: timetableEntries, fetchTeacherTimetable, subscribe: subscribeTimetable } = useTimetableStore()
  const { chapters, fetchChapters, subscribe: subscribeChapters } = useSyllabusStore()
  const { students, fetchStudents } = useStudentStore()
  const { activeSession, fetchActiveSession } = useSessionStore()

  const [view, setView] = useState<'list' | 'create' | 'grade'>('list')
  const [selectedClass, setSelectedClass] = useState<string>("")
  const [activeAssessment, setActiveAssessment] = useState<any>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  
  // Grading State
  const [gradingData, setGradingData] = useState<Record<string, { marks: number, grade: string, remarks: string }>>({})

  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    chapter_id: "",
    date: new Date().toISOString().split('T')[0],
    max_marks: 20
  })

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClasses(user.schoolId)
      fetchTeacherTimetable(user.schoolId, user.id)
      fetchAssessments(user.schoolId, undefined, 'Test')
      fetchActiveSession(user.schoolId)
      const unsubscribeAssessments = subscribe(user.schoolId)
      const unsubscribeTimetable = subscribeTimetable(user.schoolId, undefined, user.id)
      return () => {
        unsubscribeAssessments()
        unsubscribeTimetable()
      }
    }
  }, [user?.schoolId, user?.id, fetchClasses, fetchTeacherTimetable, fetchAssessments, fetchActiveSession, subscribe, subscribeTimetable])

  const assignedClasses = useMemo(() => {
    const assignedClassIds = new Set(timetableEntries.map((entry: any) => entry.class_id))
    return classes.filter((schoolClass: any) => assignedClassIds.has(schoolClass.id))
  }, [classes, timetableEntries])

  const subjectsForClass = useMemo<string[]>(() => Array.from(new Set<string>(
    timetableEntries
      .filter((entry: any) => entry.class_id === selectedClass)
      .map((entry: any) => String(entry.subject || "").trim())
      .filter(Boolean)
  )), [selectedClass, timetableEntries])

  useEffect(() => {
    if (!user?.schoolId || !user?.id || !selectedClass || !formData.subject) return
    fetchChapters(user.schoolId, user.id, selectedClass, formData.subject)
    return subscribeChapters(user.schoolId, user.id, selectedClass)
  }, [user?.schoolId, user?.id, selectedClass, formData.subject, fetchChapters, subscribeChapters])

  useEffect(() => {
    if (activeAssessment) {
      fetchStudents(user!.schoolId!, activeAssessment.class_id)
      fetchResults(activeAssessment.id)
    }
  }, [activeAssessment])

  useEffect(() => {
    if (results.length > 0) {
      const data: Record<string, any> = {}
      results.forEach(r => {
        data[r.student_id] = { marks: r.marks_obtained, grade: r.grade, remarks: r.remarks || "" }
      })
      setGradingData(data)
    } else if (students.length > 0) {
      const data: Record<string, any> = {}
      students.forEach(s => {
        data[s.id] = { marks: 0, grade: "C", remarks: "" }
      })
      setGradingData(data)
    }
  }, [results, students])

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !user.id || !selectedClass || !formData.title.trim() || !formData.subject.trim() || !formData.chapter_id) {
      toast.error("Please complete all test details")
      return
    }
    if (!Number.isFinite(formData.max_marks) || formData.max_marks <= 0) {
      toast.error("Max marks must be greater than zero")
      return
    }
    setIsSubmitting(true)
    const success = await createAssessment({
      school_id: user.schoolId,
      session_id: activeSession?.id,
      class_id: selectedClass,
      created_by: user.id,
      title: formData.title.trim(),
      subject: formData.subject.trim(),
      chapter_id: formData.chapter_id,
      assessment_type: 'Class Test',
      exam_category: 'Unit Test',
      date: formData.date,
      max_marks: parseInt(formData.max_marks as any),
      is_published: true, // Tests are usually published immediately
      results_published: false
    })
    if (success) {
      toast.success("Test assigned to class")
      setSelectedClass("")
      setFormData({ title: "", subject: "", chapter_id: "", date: new Date().toISOString().split('T')[0], max_marks: 20 })
      setView('list')
      fetchAssessments(user.schoolId, undefined, 'Test')
    } else {
      toast.error("Test could not be created. Please verify the assessments database setup.")
    }
    setIsSubmitting(false)
  }

  const handleSaveGrades = async () => {
    if (!user || !activeAssessment) return
    setIsSubmitting(true)
    
    const invalidMarks = Object.values(gradingData).some(data => !Number.isFinite(data.marks) || data.marks < 0 || data.marks > Number(activeAssessment.max_marks))
    if (invalidMarks) {
      toast.error(`Marks must be between 0 and ${activeAssessment.max_marks}`)
      setIsSubmitting(false)
      return
    }

    const resultsToSave = Object.entries(gradingData).map(([studentId, data]) => ({
      school_id: user.schoolId,
      assessment_id: activeAssessment.id,
      student_id: studentId,
      teacher_id: user.id,
      marks_obtained: data.marks,
      grade: data.grade,
      remarks: data.remarks
    }))

    const success = await submitResults(activeAssessment.id, resultsToSave)
    if (success) {
      toast.success("Grades saved successfully")
      await fetchResults(activeAssessment.id)
    } else {
      toast.error("Failed to save grades")
    }
    setIsSubmitting(false)
  }

  const handlePublishResults = async () => {
    if (!activeAssessment) return
    setIsPublishing(true)
    const success = await publishResults(activeAssessment.id)
    if (success) {
      toast.success("Test results published to parents")
      fetchAssessments(user?.schoolId!, undefined, 'Test')
      setView('list')
    } else {
      toast.error("Failed to publish results")
    }
    setIsPublishing(false)
  }

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Class Tests & Grading</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Create class tests and manage student marks</p>
          </div>
          {view === 'list' && (
            <button 
              onClick={() => setView('create')}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase tracking-widest hover:opacity-90 shadow-lg"
            >
              <Plus size={16} strokeWidth={3} /> New Test
            </button>
          )}
          {view !== 'list' && (
            <button 
              onClick={() => setView('list')}
              className="text-xs font-black uppercase text-muted-foreground hover:text-primary underline"
            >
              Back to List
            </button>
          )}
        </div>

        {view === 'list' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {assessments.map((test) => (
              <Card key={test.id} className="border-border/50 hover:border-primary/50 transition-all group overflow-hidden">
                <div className={`h-1.5 transition-opacity ${test.results_published ? 'bg-emerald-500' : 'bg-primary'}`} />
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg font-black uppercase tracking-tight">{test.title}</CardTitle>
                        {test.results_published ? (
                          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-[8px] font-black uppercase rounded border border-emerald-200">Results Live</span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[8px] font-black uppercase rounded border border-amber-200">Grading</span>
                        )}
                      </div>
                      <CardDescription className="text-[10px] font-bold uppercase">{test.subject}</CardDescription>
                    </div>
                    <span className="px-2 py-1 bg-secondary text-secondary-foreground rounded text-[10px] font-black uppercase">
                      Max: {test.max_marks}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground font-medium">Class:</span>
                      <span className="font-bold">{classes.find(c => c.id === test.class_id)?.name}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground font-medium">Date:</span>
                      <span className="font-bold">{new Date(test.date).toLocaleDateString()}</span>
                    </div>
                    <button 
                      onClick={() => {
                        setActiveAssessment(test)
                        setView('grade')
                      }}
                      className="w-full mt-2 py-2.5 rounded-xl bg-secondary text-xs font-black uppercase tracking-widest hover:bg-primary hover:text-primary-foreground transition-all flex items-center justify-center gap-2"
                    >
                      <Award size={14} /> {test.results_published ? "Update Marks" : "Enter Marks"}
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {assessments.length === 0 && (
              <div className="col-span-full py-20 flex flex-col items-center justify-center border-2 border-dashed rounded-3xl opacity-30">
                <ClipboardCheck size={48} className="mb-4" />
                <p className="font-black uppercase tracking-widest">No tests found</p>
              </div>
            )}
          </div>
        )}

        {view === 'create' && (
          <Card className="max-w-2xl mx-auto w-full shadow-2xl">
            <CardHeader className="bg-primary/5 border-b">
              <CardTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                <Plus size={20} className="text-primary" /> Create New Class Test
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleCreateTest} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Test Title</label>
                    <input required type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. Unit Test 1" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Class</label>
                    <select required value={selectedClass} onChange={e => {
                      setSelectedClass(e.target.value)
                      setFormData(previous => ({ ...previous, subject: "", chapter_id: "" }))
                    }} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none">
                      <option value="">Select Class</option>
                      {assignedClasses.map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.section ? `-${c.section}` : ""}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Subject</label>
                    <select required disabled={!selectedClass} value={formData.subject} onChange={e => setFormData({...formData, subject: e.target.value, chapter_id: ""})} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none disabled:opacity-50">
                      <option value="">Select Subject</option>
                      {subjectsForClass.map(subject => <option key={subject} value={subject}>{subject}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Chapter</label>
                    <select required disabled={!formData.subject} value={formData.chapter_id} onChange={e => setFormData({...formData, chapter_id: e.target.value})} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none disabled:opacity-50">
                      <option value="">Select Chapter</option>
                      {chapters
                        .filter((chapter: any) => chapter.class_id === selectedClass && chapter.subject === formData.subject)
                        .map((chapter: any) => <option key={chapter.id} value={chapter.id}>{chapter.chapter_name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Max Marks</label>
                      <input required type="number" value={formData.max_marks} onChange={e => setFormData({...formData, max_marks: parseInt(e.target.value)})} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Date</label>
                      <input required type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full px-4 py-3 rounded-xl border bg-background font-bold outline-none" />
                    </div>
                  </div>
                </div>
                <button disabled={isSubmitting} className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black uppercase shadow-xl hover:opacity-90 transition-all flex items-center justify-center gap-3">
                  {isSubmitting ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Assign Test to Class
                </button>
              </form>
            </CardContent>
          </Card>
        )}

        {view === 'grade' && activeAssessment && (
          <div className="space-y-6">
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="py-4 flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-primary-foreground font-black text-xl">
                    {activeAssessment.title[0]}
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight">{activeAssessment.title}</h2>
                    <p className="text-xs font-bold text-muted-foreground uppercase">{activeAssessment.subject} • Max Marks: {activeAssessment.max_marks}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {!activeAssessment.results_published && (
                    <button 
                      onClick={handlePublishResults}
                      disabled={isPublishing || results.length === 0}
                      className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg flex items-center gap-2 disabled:opacity-50"
                    >
                      {isPublishing ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />} Publish Results
                    </button>
                  )}
                  <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[10px] font-black uppercase">Grading Session Live</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/50 shadow-xl overflow-hidden">
              <CardContent className="p-0">
                <table className="w-full">
                  <thead className="bg-muted/50 border-b">
                    <tr className="text-[10px] font-black text-muted-foreground uppercase">
                      <th className="py-4 px-6 text-left">Student</th>
                      <th className="py-4 px-6 text-center w-32">Marks Obtained</th>
                      <th className="py-4 px-6 text-center w-32">Grade</th>
                      <th className="py-4 px-6 text-left">Teacher's Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {students.map((s) => (
                      <tr key={s.id} className="hover:bg-secondary/5 transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-[10px] font-black uppercase">{s.name[0]}</div>
                            <div>
                              <p className="text-sm font-bold">{s.name}</p>
                              <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest opacity-50">Roll: {s.roll}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <input 
                            type="number" 
                            max={activeAssessment.max_marks}
                            value={gradingData[s.id]?.marks || 0}
                            min={0}
                            onChange={(e) => setGradingData({...gradingData, [s.id]: {...gradingData[s.id], marks: Number(e.target.value)}})}
                            className="w-full px-3 py-2 rounded-lg border text-center font-black text-primary outline-none focus:ring-2 focus:ring-primary/20" 
                          />
                        </td>
                        <td className="py-4 px-6">
                          <select 
                            value={gradingData[s.id]?.grade || "C"}
                            onChange={(e) => setGradingData({...gradingData, [s.id]: {...gradingData[s.id], grade: e.target.value}})}
                            className="w-full px-3 py-2 rounded-lg border text-center font-bold outline-none"
                          >
                            {['A+', 'A', 'B+', 'B', 'C', 'D', 'F'].map(g => <option key={g} value={g}>{g}</option>)}
                          </select>
                        </td>
                        <td className="py-4 px-6">
                          <input 
                            type="text" 
                            value={gradingData[s.id]?.remarks || ""}
                            onChange={(e) => setGradingData({...gradingData, [s.id]: {...gradingData[s.id], remarks: e.target.value}})}
                            className="w-full px-3 py-2 rounded-lg border text-xs font-medium outline-none" 
                            placeholder="Excellent work..."
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
              <button onClick={() => setView('list')} className="px-8 py-3 rounded-xl border-2 font-black uppercase text-xs tracking-widest hover:bg-secondary transition-all">Cancel</button>
              <button 
                onClick={handleSaveGrades}
                disabled={isSubmitting}
                className="px-10 py-3 rounded-xl bg-emerald-600 text-white font-black uppercase text-xs tracking-widest shadow-xl hover:opacity-90 transition-all flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                Save Grades
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
