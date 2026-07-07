"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ClipboardCheck, Plus, Save, Trash2, Calendar as CalIcon, BookOpen, Loader2, Target, CheckCircle2, Globe, Monitor, FileText, Clock, Settings2 } from "lucide-react"
import { useAssessmentStore, useClassStore, useAuthStore, useSessionStore, useHolidayStore } from "@/lib/store"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

export default function PrincipalExamsPage() {
  const { user } = useAuthStore()
  const { assessments, isLoading, fetchAssessments, createAssessment, createAssessments, subscribe } = useAssessmentStore()
  const { classes, fetchClasses } = useClassStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { holidays, fetchHolidays } = useHolidayStore()

  const [selectedClass, setSelectedClass] = useState<string>("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [examMode, setExamMode] = useState<"Class Test" | "Academic Exam">("Class Test")
  
  // States for Class Test mode
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    date: new Date().toISOString().split('T')[0],
    max_marks: 100,
    passing_marks: 33,
    exam_category: "Unit Test" as any
  })

  // States for Academic Exam Table mode
  const [dateRange, setDateRange] = useState({ start: "", end: "" })
  const [globalTime, setGlobalTime] = useState({ start: "09:00", end: "12:00" })
  const [scheduleTable, setScheduleTable] = useState<{date: string, subject: string, start_time: string, end_time: string, max_marks: number, passing_marks: number}[]>([])

  // States for History Table Filtering
  const [historyClass, setHistoryClass] = useState<string>("")
  const [historyCategory, setHistoryCategory] = useState<string>("")

  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      exam_category: examMode === "Class Test" ? "Unit Test" : "Unit Test 1"
    }))
    if (examMode === "Academic Exam") setScheduleTable([])
    setHistoryCategory("")
  }, [examMode])

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses(user.schoolId)
      fetchHolidays(user.schoolId)
      fetchAssessments(user.schoolId, undefined, undefined)
      fetchActiveSession(user.schoolId)
      return subscribe(user.schoolId)
    }
  }, [user?.schoolId])

  const handleCreateClassTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedClass || !formData.title || !formData.subject) {
      toast.error("Please fill all fields")
      return
    }
    setIsSubmitting(true)
    const success = await createAssessment({
      school_id: user.schoolId,
      session_id: activeSession?.id,
      class_id: selectedClass,
      created_by: user.id,
      title: formData.title,
      subject: formData.subject,
      assessment_type: examMode,
      exam_category: formData.exam_category,
      date: formData.date,
      max_marks: formData.max_marks,
      passing_marks: formData.passing_marks,
      is_online: false,
      is_published: false
    })
    if (success) {
      toast.success(`${formData.exam_category} scheduled successfully`)
      
      // Dispatch notifications to Class Teacher & Students
      try {
        const [studentsRes, classRes] = await Promise.all([
          supabase.from('students').select('profile_id').eq('class_id', selectedClass).eq('status', 'active'),
          supabase.from('classes').select('name, section, class_teacher_id').eq('id', selectedClass).single()
        ])

        const students = studentsRes.data || []
        const classObj = classRes.data

        const title = `📝 Class Test: ${formData.title}`
        const message = `📚 Class: ${classObj ? `${classObj.name}-${classObj.section}` : ''}\n📖 Subject: ${formData.subject}\n📅 Date: ${new Date(formData.date).toLocaleDateString()}\n💯 Max Marks: ${formData.max_marks} | 🎯 Passing Marks: ${formData.passing_marks}\n\nPrepare well! 👍`

        const list: any[] = []
        if (classObj?.class_teacher_id) {
          list.push({
            user_id: classObj.class_teacher_id,
            title,
            message,
            type: 'test',
            priority: 'normal',
            is_read: false
          })
        }
        students.forEach((st: any) => {
          if (st.profile_id) {
            list.push({
              user_id: st.profile_id,
              title,
              message,
              type: 'test',
              priority: 'normal',
              is_read: false
            })
          }
        })

        if (list.length > 0) {
          // Profile-targeted notifications are dispatched by the database trigger.
        }
      } catch (err) {
        console.error("Failed to dispatch notifications:", err)
      }

      setFormData({ ...formData, title: "", subject: "" })
      fetchAssessments(user.schoolId, undefined, undefined)
    } else {
      toast.error("Failed to schedule exam")
    }
    setIsSubmitting(false)
  }

  const generateTable = () => {
    if (!dateRange.start || !dateRange.end) return toast.error("Select start and end dates")
    const start = new Date(dateRange.start)
    const end = new Date(dateRange.end)
    if (end < start) return toast.error("End date must be after start date")

    const newTable: any[] = []
    const holidaySet = new Set(holidays.map((h: any) => h.date))

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getDay() === 0) continue // Skip Sunday
      const dateStr = d.toISOString().split('T')[0]
      if (holidaySet.has(dateStr)) continue // Skip holidays

      newTable.push({
        date: dateStr,
        subject: "",
        start_time: globalTime.start,
        end_time: globalTime.end,
        max_marks: 100,
        passing_marks: 33
      })
    }
    
    if (newTable.length === 0) return toast.error("No valid working days found in this range")
    setScheduleTable(newTable)
  }

  const handleCreateAcademicExam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedClass || scheduleTable.length === 0) return toast.error("Please generate and fill the schedule table")
    
    const invalid = scheduleTable.some(row => !row.subject.trim())
    if (invalid) return toast.error("Please fill subject names for all scheduled dates")

    setIsSubmitting(true)
    
    const newAssessments = scheduleTable.map(row => ({
      school_id: user.schoolId,
      session_id: activeSession?.id,
      class_id: selectedClass,
      created_by: user.id,
      title: `${formData.exam_category} - ${row.subject}`,
      subject: row.subject,
      assessment_type: 'Academic Exam',
      exam_category: formData.exam_category,
      date: row.date,
      start_time: row.start_time,
      end_time: row.end_time,
      max_marks: row.max_marks,
      passing_marks: row.passing_marks,
      is_online: false,
      is_published: false
    }))

    const success = await createAssessments(newAssessments)
    if (success) {
      toast.success(`${formData.exam_category} schedule saved successfully`)

      // Dispatch notifications to Class Teacher & Students
      try {
        const [studentsRes, classRes] = await Promise.all([
          supabase.from('students').select('profile_id').eq('class_id', selectedClass).eq('status', 'active'),
          supabase.from('classes').select('name, section, class_teacher_id').eq('id', selectedClass).single()
        ])

        const students = studentsRes.data || []
        const classObj = classRes.data

        let scheduleDetails = ""
        scheduleTable.forEach((row) => {
          scheduleDetails += `\n📅 ${new Date(row.date).toLocaleDateString()} (${new Date(row.date).toLocaleDateString('en-US', { weekday: 'short' })}): ${row.subject} [🕒 ${row.start_time.slice(0, 5)} - ${row.end_time.slice(0, 5)}]`
        })

        const title = `📢 Exam Schedule: ${formData.exam_category} for Class ${classObj ? `${classObj.name}-${classObj.section}` : ''}`
        const message = `Hello everyone,\nThe detailed schedule for the **${formData.exam_category} Exam** has been successfully published by the Principal. Please review the details below:\n\n✨ **EXAM TIMETABLE** ✨${scheduleDetails}\n\n💯 Max Marks: 100 | 🎯 Passing Marks: 33%\nAll the best with your preparation! 👍`

        const list: any[] = []
        if (classObj?.class_teacher_id) {
          list.push({
            user_id: classObj.class_teacher_id,
            title,
            message,
            type: 'exam',
            priority: 'critical',
            is_read: false
          })
        }
        students.forEach((st: any) => {
          if (st.profile_id) {
            list.push({
              user_id: st.profile_id,
              title,
              message,
              type: 'exam',
              priority: 'critical',
              is_read: false
            })
          }
        })

        if (list.length > 0) {
          // Profile-targeted notifications are dispatched by the database trigger.
        }
      } catch (err) {
        console.error("Failed to dispatch notifications:", err)
      }

      setScheduleTable([])
      fetchAssessments(user.schoolId, undefined, undefined)
    } else {
      toast.error("Failed to save schedule")
    }
    setIsSubmitting(false)
  }

  const applyGlobalTime = () => {
    if (scheduleTable.length > 0) {
      setScheduleTable(scheduleTable.map(row => ({ ...row, start_time: globalTime.start, end_time: globalTime.end })))
      toast.success("Global time applied to all subjects")
    }
  }

  const addDoubleExamRow = (idx: number) => {
    const targetRow = scheduleTable[idx]
    const newT = [...scheduleTable]
    newT.splice(idx + 1, 0, {
      date: targetRow.date,
      subject: "",
      start_time: globalTime.start,
      end_time: globalTime.end,
      max_marks: 100,
      passing_marks: 33
    })
    setScheduleTable(newT)
    toast.info("Added second subject slot for " + new Date(targetRow.date).toLocaleDateString())
  }

  const removeExamRow = (idx: number) => {
    const newT = [...scheduleTable]
    newT.splice(idx, 1)
    setScheduleTable(newT)
  }

  const filteredExams = assessments.filter((a: any) => {
    const classMatch = !historyClass || a.class_id === historyClass
    const categoryMatch = !historyCategory || a.exam_category === historyCategory
    const typeMatch = a.assessment_type === examMode
    return classMatch && categoryMatch && typeMatch
  })

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Examination Control</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Define Unit Test 1, Half-Yearly, Unit Test 2, and Smart Schedule Tables</p>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${examMode === 'Class Test' ? 'lg:grid-cols-4' : 'lg:grid-cols-1'} gap-6`}>
          {/* Create Exam Form / Settings */}
          <Card className={`${examMode === 'Class Test' ? 'lg:col-span-1' : ''} border-primary/20 shadow-xl shadow-primary/5`}>
            <CardHeader className="bg-primary/5 border-b pb-4">
              <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2 text-primary">
                <Plus size={14} strokeWidth={3} /> {examMode === 'Class Test' ? 'Schedule Class Test' : 'Smart Schedule Planner'}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              
              <div className="flex items-center gap-1 p-1 bg-muted/40 rounded-xl w-full border mb-6 max-w-sm mx-auto">
                <button type="button" onClick={() => setExamMode('Class Test')} className={`flex-1 py-2 rounded-lg text-xs font-black transition-all ${examMode === 'Class Test' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Class Test</button>
                <button type="button" onClick={() => setExamMode('Academic Exam')} className={`flex-1 py-2 rounded-lg text-xs font-black transition-all ${examMode === 'Academic Exam' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'}`}>Academic Exam</button>
              </div>

              {examMode === 'Class Test' ? (
                <form onSubmit={handleCreateClassTest} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Exam Title</label>
                    <input required type="text" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. Science Test 1" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Test Category</label>
                    <select value={formData.exam_category} onChange={e => setFormData({ ...formData, exam_category: e.target.value as any })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none">
                      <option value="Unit Test">Unit Test</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Target Class</label>
                    <select required value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none">
                      <option value="">Select Class</option>
                      {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Subject</label>
                    <input required type="text" value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none" placeholder="e.g. Mathematics" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Max Marks</label>
                      <input required type="number" value={formData.max_marks} onChange={e => setFormData({ ...formData, max_marks: parseInt(e.target.value) })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Passing Marks</label>
                      <input required type="number" value={formData.passing_marks} onChange={e => setFormData({ ...formData, passing_marks: parseInt(e.target.value) })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Exam Date</label>
                    <input required type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-xs font-bold outline-none" />
                  </div>
                  <button disabled={isSubmitting} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-black uppercase text-xs tracking-widest hover:opacity-90 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 mt-4">
                    {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                    Schedule Class Test
                  </button>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* Academic Planner Settings */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-muted/20 rounded-2xl border">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Test Category</label>
                      <select value={formData.exam_category} onChange={e => setFormData({ ...formData, exam_category: e.target.value as any })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none">
                        <option value="Unit Test 1">Unit Test 1</option>
                        <option value="Half Yearly">Half Yearly</option>
                        <option value="Unit Test 2">Unit Test 2</option>
                        <option value="Final Year">Final Year</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Target Class</label>
                      <select required value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none">
                        <option value="">Select Class</option>
                        {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Start Date</label>
                      <input type="date" value={dateRange.start} onChange={e => setDateRange({ ...dateRange, start: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-xs font-bold outline-none" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">End Date</label>
                      <input type="date" value={dateRange.end} onChange={e => setDateRange({ ...dateRange, end: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-xs font-bold outline-none" />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 items-center justify-between border-t border-b py-4">
                    <div className="flex items-center gap-2">
                       <label className="text-[10px] font-black text-muted-foreground uppercase">Global Timing</label>
                       <input type="time" value={globalTime.start} onChange={e => setGlobalTime({...globalTime, start: e.target.value})} className="px-2 py-1.5 rounded-lg border bg-background text-xs font-bold w-24" />
                       <span className="text-xs font-black text-muted-foreground">TO</span>
                       <input type="time" value={globalTime.end} onChange={e => setGlobalTime({...globalTime, end: e.target.value})} className="px-2 py-1.5 rounded-lg border bg-background text-xs font-bold w-24" />
                       <button type="button" onClick={applyGlobalTime} className="p-2 bg-secondary text-secondary-foreground rounded-lg hover:opacity-80 transition-all"><Settings2 size={16} /></button>
                    </div>
                    <button type="button" onClick={generateTable} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all shadow-md flex items-center gap-2">
                       <CalIcon size={14} /> Generate Dates Table
                    </button>
                  </div>

                  {/* Table Area */}
                  {scheduleTable.length > 0 && (
                    <form onSubmit={handleCreateAcademicExam} className="space-y-4">
                      <div className="overflow-x-auto border rounded-xl bg-background">
                         <table className="w-full">
                            <thead className="bg-muted/50 border-b">
                              <tr className="text-[10px] font-black text-muted-foreground uppercase text-left">
                                <th className="p-3 pl-4">Date</th>
                                <th className="p-3">Day</th>
                                <th className="p-3">Subject</th>
                                <th className="p-3 text-center">Timings</th>
                                <th className="p-3 text-center">Max</th>
                                <th className="p-3 text-center">Pass</th>
                                <th className="p-3 text-center">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y text-xs font-bold">
                               {scheduleTable.map((row, idx) => (
                                 <tr key={idx} className="hover:bg-muted/20">
                                   <td className="p-3 pl-4 whitespace-nowrap text-primary">{new Date(row.date).toLocaleDateString()}</td>
                                   <td className="p-3 whitespace-nowrap">{new Date(row.date).toLocaleDateString('en-US', { weekday: 'short' })}</td>
                                   <td className="p-3 min-w-[150px]">
                                      <input required type="text" value={row.subject} onChange={e => {
                                         const newT = [...scheduleTable];
                                         newT[idx].subject = e.target.value;
                                         setScheduleTable(newT);
                                      }} className="w-full px-3 py-1.5 rounded-lg border bg-background outline-none focus:border-primary" placeholder="Subject Name" />
                                   </td>
                                   <td className="p-3 whitespace-nowrap flex items-center gap-1 justify-center">
                                      <input required type="time" value={row.start_time} onChange={e => {
                                         const newT = [...scheduleTable]; newT[idx].start_time = e.target.value; setScheduleTable(newT);
                                      }} className="px-2 py-1 rounded-md border text-[10px]" />
                                      -
                                      <input required type="time" value={row.end_time} onChange={e => {
                                         const newT = [...scheduleTable]; newT[idx].end_time = e.target.value; setScheduleTable(newT);
                                      }} className="px-2 py-1 rounded-md border text-[10px]" />
                                   </td>
                                   <td className="p-3">
                                      <input required type="number" value={row.max_marks} onChange={e => {
                                         const newT = [...scheduleTable]; newT[idx].max_marks = parseInt(e.target.value) || 0; setScheduleTable(newT);
                                      }} className="w-16 px-2 py-1 rounded-md border text-center mx-auto block" />
                                   </td>
                                   <td className="p-3">
                                      <input required type="number" value={row.passing_marks} onChange={e => {
                                         const newT = [...scheduleTable]; newT[idx].passing_marks = parseInt(e.target.value) || 0; setScheduleTable(newT);
                                      }} className="w-16 px-2 py-1 rounded-md border text-center mx-auto block" />
                                   </td>
                                   <td className="p-3 text-center">
                                     <div className="flex items-center justify-center gap-1">
                                       <button type="button" onClick={() => addDoubleExamRow(idx)} className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-all text-[9px] font-black uppercase flex items-center gap-1" title="Add another subject on this date">
                                         <Plus size={10} /> Double
                                       </button>
                                       {scheduleTable.filter(r => r.date === row.date).length > 1 && (
                                         <button type="button" onClick={() => removeExamRow(idx)} className="p-1 bg-rose-50 text-rose-700 rounded-lg hover:bg-rose-100 transition-all" title="Remove this subject slot">
                                           <Trash2 size={12} />
                                         </button>
                                       )}
                                     </div>
                                   </td>
                                 </tr>
                               ))}
                            </tbody>
                         </table>
                      </div>
                      <div className="flex justify-end">
                        <button disabled={isSubmitting} type="submit" className="px-8 py-3.5 rounded-xl bg-primary text-primary-foreground font-black uppercase text-xs tracking-widest hover:opacity-90 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2">
                          {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          Save Academic Schedule
                        </button>
                      </div>
                    </form>
                  )}

                </div>
              )}
            </CardContent>
          </Card>

          {/* Exam List */}
          <div className={`${examMode === 'Class Test' ? 'lg:col-span-3' : 'lg:col-span-1'} space-y-4`}>
            <Card className="border-border/50 shadow-xl overflow-hidden">
              <CardHeader className="bg-muted/30 border-b flex flex-col md:flex-row md:items-center justify-between gap-4 py-4 px-6">
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <CalIcon size={16} className="text-primary" /> Comprehensive Exam Schedule
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Class Filter */}
                  <select 
                    value={historyClass} 
                    onChange={e => setHistoryClass(e.target.value)} 
                    className="px-3 py-1.5 rounded-xl border bg-background text-[10px] font-black uppercase outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                  >
                    <option value="">All Classes</option>
                    {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                  </select>

                  {/* Category Filter */}
                  <select 
                    value={historyCategory} 
                    onChange={e => setHistoryCategory(e.target.value)} 
                    className="px-3 py-1.5 rounded-xl border bg-background text-[10px] font-black uppercase outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                  >
                    <option value="">All Categories</option>
                    {examMode === 'Class Test' ? (
                      <option value="Unit Test">Unit Test</option>
                    ) : (
                      <>
                        <option value="Unit Test 1">Unit Test 1</option>
                        <option value="Half Yearly">Half Yearly</option>
                        <option value="Unit Test 2">Unit Test 2</option>
                        <option value="Final Year">Final Year</option>
                      </>
                    )}
                  </select>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full">
                    <thead className="bg-muted/50 border-b sticky top-0 z-10 backdrop-blur-sm">
                      <tr className="text-[10px] font-black text-muted-foreground uppercase">
                        <th className="py-4 px-6 text-left">Exam / Category</th>
                        <th className="py-4 px-6 text-left">Class / Subject</th>
                        <th className="py-4 px-6 text-center">Date & Time</th>
                        <th className="py-4 px-6 text-center">Format</th>
                        <th className="py-4 px-6 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {isLoading ? (
                        <tr><td colSpan={5} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                      ) : filteredExams.length === 0 ? (
                        <tr><td colSpan={5} className="py-20 text-center text-muted-foreground font-bold italic">No exams scheduled yet.</td></tr>
                      ) : filteredExams.map((exam: any) => (
                        <tr key={exam.id} className="hover:bg-secondary/5 transition-colors">
                          <td className="py-4 px-6">
                            <div>
                              <p className="text-sm font-black text-foreground uppercase tracking-tight">{exam.title}</p>
                              <p className="text-[9px] font-bold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full inline-block mt-1 uppercase">{exam.exam_category}</p>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <p className="font-black text-xs">Class {classes.find((c: any) => c.id === exam.class_id)?.name}</p>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase">{exam.subject}</p>
                          </td>
                          <td className="py-4 px-6 text-center">
                            <span className="text-xs font-black block">{new Date(exam.date).toLocaleDateString()}</span>
                            {exam.start_time && <span className="text-[9px] font-bold text-muted-foreground flex items-center justify-center gap-1 mt-1"><Clock size={10} /> {exam.start_time.slice(0, 5)} - {exam.end_time?.slice(0, 5)}</span>}
                          </td>
                          <td className="py-4 px-6 text-center">
                             <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[9px] font-black uppercase border ${exam.assessment_type === 'Academic Exam' ? 'bg-purple-50 text-purple-700 border-purple-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                               <FileText size={10} /> {exam.assessment_type}
                             </div>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button 
                              onClick={async () => {
                                const { error } = await supabase.from('academic_assessments').update({ is_published: !exam.is_published }).eq('id', exam.id)
                                if (!error) {
                                  toast.success(`Schedule ${!exam.is_published ? 'announced' : 'moved to draft'}`)
                                  fetchAssessments(user?.schoolId!, undefined, undefined)
                                }
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase border-2 transition-all ${exam.is_published ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100' : 'bg-orange-50 text-orange-700 border-orange-100 hover:bg-orange-100'}`}
                            >
                              {exam.is_published ? (
                                <span className="flex items-center gap-1"><CheckCircle2 size={10} /> Announced</span>
                              ) : (
                                <span className="flex items-center gap-1"><Globe size={10} /> Publish Schedule</span>
                              )}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
