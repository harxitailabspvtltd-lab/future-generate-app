"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileText, Calendar, Edit, Save, Loader2, Search, CheckCircle2, AlertCircle, Globe } from "lucide-react"
import { useAuthStore, useAssessmentStore, useClassStore, useStudentStore } from "@/lib/store"
import { toast } from "sonner"

export default function TeacherExamsPage() {
  const { user } = useAuthStore()
  const { assessments, results, isLoading, fetchAssessments, fetchResults, submitResults, publishAssessment, publishResults } = useAssessmentStore()
  const { classes, fetchClassByTeacher } = useClassStore()
  const { students, fetchStudents } = useStudentStore()

  const [selectedExam, setSelectedExam] = useState<string>("")
  const [marksData, setMarksData] = useState<Record<string, number>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [isPublishingSchedule, setIsPublishingSchedule] = useState(false)

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchClassByTeacher(user.schoolId, user.id)
      fetchAssessments(user.schoolId, undefined, 'Exam')
    }
  }, [user?.schoolId, user?.id])

  useEffect(() => {
    if (selectedExam && user?.schoolId) {
      const exam = assessments.find(a => a.id === selectedExam)
      if (exam) {
        fetchStudents(user.schoolId, exam.class_id)
        fetchResults(selectedExam)
      }
    }
  }, [selectedExam, user?.schoolId])

  useEffect(() => {
    // Pre-fill existing marks
    const initialMarks: Record<string, number> = {}
    results.forEach(r => {
      initialMarks[r.student_id] = r.marks_obtained
    })
    setMarksData(initialMarks)
  }, [results])

  const handleSaveMarks = async () => {
    if (!selectedExam || !user?.schoolId || !user.id) return
    setIsSubmitting(true)

    const payload = Object.entries(marksData).map(([studentId, marks]) => ({
      assessment_id: selectedExam,
      student_id: studentId,
      teacher_id: user.id,
      marks_obtained: marks,
      school_id: user.schoolId
    }))

    const success = await submitResults(selectedExam, payload)
    if (success) {
      toast.success("Marks saved successfully")
    } else {
      toast.error("Failed to save marks")
    }
    setIsSubmitting(false)
  }

  const handlePublishSchedule = async () => {
    if (!selectedExam) return
    setIsPublishingSchedule(true)
    const success = await publishAssessment(selectedExam)
    if (success) {
      toast.success("Exam schedule announced to parents!")
      fetchAssessments(user?.schoolId!, undefined, 'Exam')
    } else {
      toast.error("Failed to publish schedule")
    }
    setIsPublishingSchedule(false)
  }

  const handlePublishResults = async () => {
    if (!selectedExam) return
    setIsPublishing(true)
    const success = await publishResults(selectedExam)
    if (success) {
      toast.success("Results published to parent portal!")
      fetchAssessments(user?.schoolId!, undefined, 'Exam')
    } else {
      toast.error("Failed to publish results")
    }
    setIsPublishing(false)
  }

  // Filter exams relevant to this teacher (only for classes they teach)
  const myExams = assessments.filter(a => classes.some(c => c.id === a.class_id))
  const currentExam = assessments.find(a => a.id === selectedExam)

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Exam Marks Entry</h1>
            <p className="text-sm text-muted-foreground font-medium">Input and update student scores for scheduled exams</p>
          </div>
          <div className="w-full sm:w-auto">
             <select 
                value={selectedExam} 
                onChange={e => setSelectedExam(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
             >
                <option value="">-- Select Exam --</option>
                {myExams.map(e => (
                   <option key={e.id} value={e.id}>{e.title} ({e.subject}) - {new Date(e.date).toLocaleDateString()}</option>
                ))}
             </select>
          </div>
        </div>

        {selectedExam ? (
           <Card className="border-none shadow-xl">
              <CardHeader className="bg-muted/30 border-b flex flex-row items-center justify-between p-6">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary"><FileText size={20} /></div>
                    <div>
                       <div className="flex items-center gap-2">
                        <CardTitle className="text-lg font-black uppercase tracking-tight">
                            {currentExam?.title}
                        </CardTitle>
                        <div className="flex gap-1">
                          {currentExam?.is_published ? (
                            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[8px] font-black uppercase rounded-full border border-indigo-200">Schedule Announced</span>
                          ) : (
                            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-[8px] font-black uppercase rounded-full border border-orange-200">Schedule Draft</span>
                          )}
                          {currentExam?.results_published ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[8px] font-black uppercase rounded-full border border-emerald-200">Results Published</span>
                          ) : (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[8px] font-black uppercase rounded-full border border-slate-200">Results Draft</span>
                          )}
                        </div>
                       </div>
                       <p className="text-xs font-bold text-muted-foreground uppercase">
                          Max Marks: {currentExam?.max_marks}
                       </p>
                    </div>
                 </div>
                 <div className="flex items-center gap-2">
                    {!currentExam?.is_published && (
                      <button 
                        onClick={handlePublishSchedule}
                        disabled={isPublishingSchedule}
                        className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg disabled:opacity-50"
                      >
                        {isPublishingSchedule ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />} Announce Schedule
                      </button>
                    )}
                    {!currentExam?.results_published && (
                      <button 
                        onClick={handlePublishResults}
                        disabled={isPublishing || results.length === 0}
                        className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                      >
                        {isPublishing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Publish Results
                      </button>
                    )}
                    <button 
                        onClick={handleSaveMarks}
                        disabled={isSubmitting}
                        className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-black uppercase text-xs tracking-widest hover:opacity-90 transition-all shadow-lg shadow-emerald-200"
                    >
                        {isSubmitting ? <Loader2 className="animate-spin" size={14} /> : <Save size={14} />} Save All
                    </button>
                 </div>
              </CardHeader>
              <CardContent className="p-0">
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                       <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] tracking-widest border-b">
                          <tr>
                             <th className="px-6 py-4">Roll No</th>
                             <th className="px-6 py-4">Student Name</th>
                             <th className="px-6 py-4 text-center">Marks Obtained</th>
                             <th className="px-6 py-4 text-center">Status</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y">
                          {students.map((s) => {
                             const marks = marksData[s.id]
                             const max = assessments.find(a => a.id === selectedExam)?.max_marks || 100
                             return (
                                <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                                   <td className="px-6 py-4 font-black text-muted-foreground">{s.roll}</td>
                                   <td className="px-6 py-4 font-bold">{s.name}</td>
                                   <td className="px-6 py-4 text-center">
                                      <input 
                                         type="number" 
                                         value={marks ?? ""} 
                                         onChange={e => setMarksData({ ...marksData, [s.id]: Number(e.target.value) })}
                                         className="w-24 px-3 py-1.5 text-center font-black rounded-lg border-2 border-border focus:border-primary outline-none"
                                         max={max}
                                      />
                                   </td>
                                   <td className="px-6 py-4 text-center">
                                      {marks !== undefined ? (
                                         <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                            (marks / max) >= 0.33 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                                         }`}>
                                            {(marks / max) >= 0.33 ? 'Pass' : 'Fail'}
                                         </span>
                                      ) : (
                                         <span className="text-[9px] font-bold text-muted-foreground uppercase">-</span>
                                      )}
                                   </td>
                                </tr>
                             )
                          })}
                       </tbody>
                    </table>
                 </div>
              </CardContent>
           </Card>
        ) : (
           <div className="py-32 flex flex-col items-center justify-center text-center border-2 border-dashed rounded-3xl bg-secondary/10">
              <Calendar size={48} className="text-muted-foreground opacity-20 mb-4" />
              <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">No Exam Selected</p>
              <p className="text-xs text-muted-foreground mt-1">Please choose an exam from the dropdown to start grading.</p>
           </div>
        )}
      </div>
    </DashboardLayout>
  )
}
