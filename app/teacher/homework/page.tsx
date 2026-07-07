"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, Plus, CheckCircle2, Clock, Eye, Send, Loader2, X, ChevronRight, BookOpen, ClipboardList, Calendar as CalendarIcon, Edit2 } from "lucide-react"
import { useAuthStore, useTimetableStore, useSyllabusStore, useHomeworkStore, useClassStore, useStudentStore } from "@/lib/store"
import { toast } from "sonner"

const WORK_TYPES = [
  "MCQS",
  "Fill the blanks",
  "True & False",
  "Match the following",
  "Very short Type",
  "Short type",
  "Long type",
  "Other"
]

export default function TeacherHomeworkPage() {
  const { user } = useAuthStore()
  const { entries: timetableEntries, fetchTeacherTimetable } = useTimetableStore()
  const { chapters, fetchChapters } = useSyllabusStore()
  const { homeworks, isLoading: loadingHomework, fetchTeacherHomework, addHomework, updateHomework, finalizeCopyCheck, subscribe: subscribeHomework } = useHomeworkStore()
  const { classes, fetchClasses, subscribe: subscribeClasses } = useClassStore()
  const { students, fetchStudents } = useStudentStore()

  const [activeTab, setActiveTab] = useState<"list" | "check">("list")
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedHomework, setSelectedHomework] = useState<any>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [filterDate, setFilterDate] = useState<string>("")

  // Copy Check State
  const [checkingHomework, setCheckingHomework] = useState<any>(null)
  const [checkRecords, setCheckRecords] = useState<Record<string, { status: string, grade: string, feedback: string, reason: string }>>({})
  const [isFinalizing, setIsFinalizing] = useState(false)

  // Initialize records when starting check
  useEffect(() => {
    if (checkingHomework) {
      const classStudents = students.filter(s => s.class_id === checkingHomework.class_id)
      const initial: Record<string, { status: string, grade: string, feedback: string, reason: string }> = {}
      classStudents.forEach(s => {
        initial[s.id] = { status: 'Checked', grade: 'A', feedback: '', reason: '' }
      })
      setCheckRecords(initial)
    }
  }, [checkingHomework, students])

  // Form State
  const [formData, setFormData] = useState({
    class_id: "",
    subject: "",
    chapter_id: "",
    title: "",
    homework_type: "Reading" as "Reading" | "Writing" | "Learn",
    due_date: "",
    description: ""
  })

  const [workDetails, setWorkDetails] = useState<Record<string, { enabled: boolean, quantity: string }>>(
    WORK_TYPES.reduce((acc, type) => ({ ...acc, [type]: { enabled: false, quantity: "" } }), {})
  )

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchTeacherTimetable(user.schoolId, user.id)
      fetchTeacherHomework(user.schoolId, user.id, filterDate)
      fetchClasses(user.schoolId)
      
      const unsubHomework = subscribeHomework(user.schoolId, user.id)
      const unsubClasses = subscribeClasses(user.schoolId, user.id)
      
      return () => {
        unsubHomework()
        unsubClasses()
      }
    }
  }, [user?.schoolId, user?.id, filterDate, fetchTeacherTimetable, fetchTeacherHomework, fetchClasses, subscribeHomework, subscribeClasses])

  // Initialize Check Records when a homework is selected for checking
  useEffect(() => {
    if (checkingHomework && user?.schoolId) {
      fetchStudents(user.schoolId, checkingHomework.class_id)
    }
  }, [checkingHomework, user?.schoolId, fetchStudents])

  useEffect(() => {
    if (checkingHomework && students.length > 0) {
      const initialRecords: Record<string, { status: string, grade: string, feedback: string, reason: string }> = {}
      students.forEach(s => {
        initialRecords[s.id] = { status: 'Checked', grade: 'A', feedback: '', reason: '' }
      })
      setCheckRecords(initialRecords)
    }
  }, [checkingHomework, students])

  // Get unique classes from timetable
  const assignedClasses = Array.from(new Set(timetableEntries.map(e => e.class_id)))
    .map(id => classes.find(c => c.id === id))
    .filter(Boolean)

  // Get subjects for selected class from timetable
  const subjectsForClass = Array.from(new Set(
    timetableEntries
      .filter(e => e.class_id === formData.class_id)
      .map(e => e.subject)
  ))

  useEffect(() => {
    if (user?.schoolId && user?.id && formData.class_id && formData.subject) {
      fetchChapters(user.schoolId, user.id, formData.class_id, formData.subject)
    }
  }, [user?.schoolId, user?.id, formData.class_id, formData.subject, fetchChapters])

  const handleWorkDetailChange = (type: string, field: "enabled" | "quantity", value: any) => {
    setWorkDetails(prev => ({
      ...prev,
      [type]: { ...prev[type], [field]: value }
    }))
  }

  const resetForm = () => {
    setFormData({
      class_id: "",
      subject: "",
      chapter_id: "",
      title: "",
      homework_type: "Reading",
      due_date: "",
      description: ""
    })
    setWorkDetails(WORK_TYPES.reduce((acc, type) => ({ ...acc, [type]: { enabled: false, quantity: "" } }), {}))
    setIsEditing(false)
    setSelectedHomework(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !user?.id) return

    if (!formData.class_id || !formData.subject || !formData.chapter_id || !formData.title || !formData.due_date) {
      toast.error("Please fill all required fields")
      return
    }

    setIsSubmitting(true)

    // Filter enabled work details
    const finalWorkDetails = Object.entries(workDetails)
      .filter(([_, details]) => details.enabled)
      .reduce((acc, [type, details]) => ({ ...acc, [type]: details.quantity }), {})

    if ((formData.homework_type === "Writing" || formData.homework_type === "Learn") && Object.keys(finalWorkDetails).length === 0) {
      toast.error("Please select at least one work type detail")
      setIsSubmitting(false)
      return
    }

    const payload = {
      ...formData,
      work_details: finalWorkDetails,
    }

    let success = false
    if (isEditing && selectedHomework) {
      success = await updateHomework(selectedHomework.id, payload)
    } else {
      success = await addHomework({
        school_id: user.schoolId,
        teacher_id: user.id,
        ...payload,
        status: "Active"
      })
    }

    if (success) {
      toast.success(isEditing ? "Homework updated successfully" : "Homework assigned successfully")
      setShowAssignModal(false)
      setShowDetailsModal(false)
      resetForm()
    } else {
      toast.error("Failed to save homework")
    }
    setIsSubmitting(false)
  }

  const openDetails = (hw: any) => {
    setSelectedHomework(hw)
    setShowDetailsModal(true)
  }

  const startEdit = () => {
    if (!selectedHomework) return
    setFormData({
      class_id: selectedHomework.class_id,
      subject: selectedHomework.subject,
      chapter_id: selectedHomework.chapter_id,
      title: selectedHomework.title,
      homework_type: selectedHomework.homework_type,
      due_date: selectedHomework.due_date,
      description: selectedHomework.description || ""
    })
    
    // Set work details
    const newWorkDetails = WORK_TYPES.reduce((acc, type) => {
      const qty = selectedHomework.work_details[type]
      return { 
        ...acc, 
        [type]: { enabled: !!qty, quantity: qty || "" } 
      }
    }, {})
    setWorkDetails(newWorkDetails)
    
    setIsEditing(true)
    setShowDetailsModal(false)
    setShowAssignModal(true)
  }

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Homework Management</h1>
            <p className="text-sm text-muted-foreground font-medium">Assign, track and review student homework</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 bg-card border-2 border-border rounded-xl">
              <CalendarIcon size={16} className="text-muted-foreground" />
              <input 
                type="date" 
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-transparent text-xs font-bold outline-none"
              />
              {filterDate && (
                <button onClick={() => setFilterDate("")} className="p-1 hover:bg-secondary rounded-md">
                  <X size={12} />
                </button>
              )}
            </div>
            <button 
              onClick={() => { resetForm(); setShowAssignModal(true); }}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase hover:opacity-90 transition-all shadow-lg shadow-primary/20"
            >
              <Plus size={18} /> Assign Homework
            </button>
          </div>
        </div>

        <div className="flex gap-4 border-b border-border/40">
          <button
            onClick={() => setActiveTab("list")}
            className={`pb-4 text-xs font-black uppercase tracking-widest transition-all relative ${
              activeTab === "list" ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Assigned Homework
            {activeTab === "list" && <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full" />}
          </button>
          <button
            onClick={() => setActiveTab("check")}
            className={`pb-4 text-xs font-black uppercase tracking-widest transition-all relative ${
              activeTab === "check" ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Copy Check (Submissions)
            {activeTab === "check" && <div className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full" />}
          </button>
        </div>

        {activeTab === "list" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loadingHomework ? (
              <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
            ) : homeworks.length === 0 ? (
              <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl">
                <BookOpen size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                <p className="text-muted-foreground font-bold italic">No homework found for this selection.</p>
              </div>
            ) : homeworks.map((hw) => (
              <Card key={hw.id} className="group hover:border-primary/50 transition-all border-2 border-border/40 shadow-none hover:shadow-xl hover:shadow-primary/5">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                      <FileText size={20} />
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider ${
                        hw.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-secondary text-muted-foreground"
                      }`}>
                        {hw.status}
                      </span>
                      {hw.copy_check_finalized && (
                        <span className="text-[8px] font-black text-emerald-600 uppercase flex items-center gap-1">
                          <CheckCircle2 size={10} /> Finalized
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-black text-foreground group-hover:text-primary transition-colors line-clamp-1">{hw.title}</h3>
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mt-1">
                      {hw.subject} • {classes.find(c => c.id === hw.class_id)?.name}-{classes.find(c => c.id === hw.class_id)?.section}
                    </p>
                    
                    <div className="mt-4 flex items-center gap-3 p-3 bg-secondary/30 rounded-xl">
                      <Clock size={14} className="text-primary" />
                      <div>
                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest leading-none">Due Date</p>
                        <p className="text-xs font-black text-foreground mt-1">{new Date(hw.due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-dashed flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-primary px-2 py-1 bg-primary/5 rounded-md uppercase tracking-wider">
                          {hw.homework_type}
                        </span>
                      </div>
                      <button 
                        onClick={() => openDetails(hw)}
                        className="text-[10px] font-black text-foreground uppercase hover:underline flex items-center gap-1"
                      >
                        View Details <ChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {!checkingHomework ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {homeworks.filter(h => new Date(h.due_date) <= new Date()).length === 0 ? (
                  <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl">
                    <ClipboardList size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                    <p className="text-muted-foreground font-bold italic">No pending copy checks for due homework.</p>
                  </div>
                ) : homeworks.filter(h => new Date(h.due_date) <= new Date()).map((hw) => (
                  <Card key={hw.id} className="border-2 border-border/40 shadow-none hover:border-primary transition-all">
                    <CardContent className="p-5">
                      <div className="flex justify-between mb-4">
                        <div className="p-2 rounded-lg bg-orange-100 text-orange-600"><Clock size={18} /></div>
                        {hw.copy_check_finalized ? (
                          <Badge className="bg-emerald-500 hover:bg-emerald-600 text-[10px] font-black uppercase">Finalized</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-black uppercase border-orange-200 text-orange-600">Due for Check</Badge>
                        )}
                      </div>
                      <h3 className="font-black text-foreground">{hw.title}</h3>
                      <p className="text-[10px] font-black text-muted-foreground uppercase mt-1">
                        {hw.subject} • {classes.find(c => c.id === hw.class_id)?.name}-{classes.find(c => c.id === hw.class_id)?.section}
                      </p>
                      <button 
                        onClick={() => setCheckingHomework(hw)}
                        className="w-full mt-4 py-2 rounded-lg bg-primary text-primary-foreground text-[10px] font-black uppercase shadow-lg shadow-primary/10 hover:opacity-90"
                      >
                        {hw.copy_check_finalized ? "Edit Grading" : "Start Copy Check"}
                      </button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border-2 border-border/40 shadow-none overflow-hidden animate-in slide-in-from-right-4 duration-300">
                <CardHeader className="bg-muted/30 border-b flex flex-row items-center justify-between">
                  <div>
                    <button onClick={() => setCheckingHomework(null)} className="text-[10px] font-black text-primary uppercase flex items-center gap-1 mb-2 hover:underline">
                      <ChevronRight size={12} className="rotate-180" /> Back to list
                    </button>
                    <CardTitle className="text-lg font-black uppercase tracking-tight">Copy Check: {checkingHomework.title}</CardTitle>
                    <CardDescription className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-1">
                      {checkingHomework.subject} • Class {classes.find(c => c.id === checkingHomework.class_id)?.name}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Auto-Rule</p>
                      <p className="text-[8px] font-bold text-emerald-600 uppercase italic">Default set to 'Checked'</p>
                    </div>
                    <button
                      onClick={async () => {
                        if (!user?.schoolId) return
                        setIsFinalizing(true)
                        const recordsArray = Object.entries(checkRecords).map(([sid, data]) => ({
                          student_id: sid,
                          status: data.status,
                          grade: data.status === 'Checked' ? data.grade : null,
                          teacher_feedback: data.feedback,
                          reason: data.reason
                        }))
                        const success = await finalizeCopyCheck(user.schoolId, checkingHomework.id, recordsArray)
                        if (success) {
                          toast.success("Copy check finalized and parents notified!")
                          setCheckingHomework(null)
                        } else {
                          toast.error("Failed to finalize check")
                        }
                        setIsFinalizing(false)
                      }}
                      disabled={isFinalizing}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-black uppercase hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 disabled:opacity-50"
                    >
                      {isFinalizing ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                      Save Grades & Notify
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-muted/20 border-b">
                          <th className="text-left py-4 px-6 text-[10px] font-black uppercase text-muted-foreground tracking-widest">Roll</th>
                          <th className="text-left py-4 px-6 text-[10px] font-black uppercase text-muted-foreground tracking-widest">Student Name</th>
                          <th className="text-center py-4 px-6 text-[10px] font-black uppercase text-muted-foreground tracking-widest">Check Status</th>
                          <th className="text-center py-4 px-6 text-[10px] font-black uppercase text-muted-foreground tracking-widest">Grade</th>
                          <th className="text-right py-4 px-6 text-[10px] font-black uppercase text-muted-foreground tracking-widest">Feedback / Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {students.map((s) => (
                          <tr key={s.id} className="hover:bg-secondary/5 transition-colors">
                            <td className="py-4 px-6 font-black text-muted-foreground text-xs">{s.roll}</td>
                            <td className="py-4 px-6 font-bold text-foreground text-sm">{s.name}</td>
                            <td className="py-4 px-6">
                              <div className="flex items-center justify-center gap-2">
                                {['Checked', 'Unchecked', 'Incomplete'].map((status) => (
                                  <button
                                    key={status}
                                    onClick={() => setCheckRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], status } }))}
                                    className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all border-2 ${
                                      checkRecords[s.id]?.status === status
                                      ? (status === 'Checked' ? 'bg-emerald-500 border-emerald-500 text-white' : 
                                         status === 'Unchecked' ? 'bg-red-500 border-red-500 text-white' : 
                                         'bg-orange-500 border-orange-500 text-white')
                                      : 'bg-card border-border text-muted-foreground hover:border-primary/30'
                                    }`}
                                  >
                                    {status}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="py-4 px-6 text-center">
                              <select
                                value={checkRecords[s.id]?.grade || 'A'}
                                disabled={checkRecords[s.id]?.status !== 'Checked'}
                                onChange={(e) => setCheckRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], grade: e.target.value } }))}
                                className="min-w-20 rounded-lg border-2 border-border bg-background px-3 py-1.5 text-xs font-black outline-none disabled:opacity-40"
                              >
                                {['A+', 'A', 'B+', 'B', 'C', 'D', 'E'].map(grade => <option key={grade} value={grade}>{grade}</option>)}
                              </select>
                            </td>
                            <td className="py-4 px-6 text-right">
                              {(checkRecords[s.id]?.status === 'Unchecked' || checkRecords[s.id]?.status === 'Incomplete') ? (
                                <input 
                                  required
                                  type="text"
                                  placeholder="Enter reason..."
                                  value={checkRecords[s.id]?.reason || ''}
                                  onChange={(e) => setCheckRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], reason: e.target.value } }))}
                                  className="w-full max-w-[200px] px-3 py-1.5 bg-secondary/30 border-2 border-border/50 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all animate-in slide-in-from-right-2"
                                />
                              ) : (
                                <input
                                  type="text"
                                  placeholder="Teacher feedback (optional)"
                                  value={checkRecords[s.id]?.feedback || ''}
                                  onChange={(e) => setCheckRecords(prev => ({ ...prev, [s.id]: { ...prev[s.id], feedback: e.target.value } }))}
                                  className="w-full max-w-[220px] px-3 py-1.5 bg-secondary/30 border-2 border-border/50 rounded-lg text-[10px] font-bold outline-none focus:border-primary transition-all"
                                />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Details Modal */}
        {showDetailsModal && selectedHomework && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg border-2 border-border shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedHomework.title}</CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Homework Details</p>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={startEdit}
                    className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"
                  >
                    <Edit2 size={20} />
                  </button>
                  <button 
                    onClick={() => setShowDetailsModal(false)}
                    className="p-2 hover:bg-secondary rounded-lg transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Class</p>
                    <p className="text-sm font-black text-foreground mt-1">
                      {classes.find(c => c.id === selectedHomework.class_id)?.name}-{classes.find(c => c.id === selectedHomework.class_id)?.section}
                    </p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Subject</p>
                    <p className="text-sm font-black text-foreground mt-1">{selectedHomework.subject}</p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Type</p>
                    <p className="text-sm font-black text-primary mt-1 uppercase">{selectedHomework.homework_type}</p>
                  </div>
                  <div className="p-4 bg-secondary/30 rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Due Date</p>
                    <p className="text-sm font-black text-foreground mt-1">{new Date(selectedHomework.due_date).toLocaleDateString('en-GB')}</p>
                  </div>
                </div>

                {Object.keys(selectedHomework.work_details).length > 0 && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Work Items</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(selectedHomework.work_details).map(([type, qty]: any) => (
                        <div key={type} className="flex items-center justify-between p-2 bg-primary/5 rounded-lg border border-primary/10">
                          <span className="text-[10px] font-black text-foreground uppercase tracking-wider">{type}</span>
                          <span className="text-xs font-black text-primary">x{qty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedHomework.description && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Instructions</p>
                    <p className="text-sm text-foreground font-medium p-4 bg-secondary/20 rounded-xl border border-border/50">
                      {selectedHomework.description}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Assign/Edit Homework Modal */}
        {showAssignModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-2 border-border shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-card z-10">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">
                    {isEditing ? "Edit Homework" : "Assign New Homework"}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Fill in the details to notify students and parents</p>
                </div>
                <button 
                  onClick={() => { setShowAssignModal(false); resetForm(); }}
                  className="p-2 hover:bg-secondary rounded-lg transition-colors"
                >
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select Class</label>
                      <select 
                        required
                        value={formData.class_id}
                        onChange={(e) => setFormData({ ...formData, class_id: e.target.value, subject: "", chapter_id: "" })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      >
                        <option value="">Choose Class</option>
                        {assignedClasses.map(c => (
                          <option key={c?.id} value={c?.id}>{c?.name}-{c?.section}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select Subject</label>
                      <select 
                        required
                        disabled={!formData.class_id}
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value, chapter_id: "" })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all disabled:opacity-50"
                      >
                        <option value="">Choose Subject</option>
                        {subjectsForClass.map((s: any) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select Chapter</label>
                      <select 
                        required
                        disabled={!formData.subject}
                        value={formData.chapter_id}
                        onChange={(e) => setFormData({ ...formData, chapter_id: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all disabled:opacity-50"
                      >
                        <option value="">Choose Chapter</option>
                        {chapters.map(c => (
                          <option key={c.id} value={c.id}>{c.chapter_name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Homework Title</label>
                      <input 
                        required
                        type="text"
                        placeholder="e.g. Exercise 2.1 Complete"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Homework Type</label>
                      <div className="flex p-1 bg-secondary/50 rounded-xl gap-1">
                        {["Reading", "Writing", "Learn"].map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setFormData({ ...formData, homework_type: type as any })}
                            className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${
                              formData.homework_type === type ? "bg-card shadow-sm text-primary" : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Due Date</label>
                      <input 
                        required
                        type="date"
                        min={!isEditing ? new Date().toISOString().split('T')[0] : undefined}
                        value={formData.due_date}
                        onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      />
                    </div>
                  </div>

                  {/* Work Details Subsection for Writing/Learn */}
                  {(formData.homework_type === "Writing" || formData.homework_type === "Learn") && (
                    <div className="p-4 bg-primary/5 rounded-2xl border-2 border-primary/10 animate-in slide-in-from-top-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-primary mb-4 block">
                        {formData.homework_type} Work Details (Quantities)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {WORK_TYPES.map((type) => (
                          <div key={type} className="flex items-center gap-3 p-2 bg-card rounded-xl border border-border/50">
                            <input 
                              type="checkbox"
                              checked={workDetails[type].enabled}
                              onChange={(e) => handleWorkDetailChange(type, "enabled", e.target.checked)}
                              className="w-4 h-4 rounded border-2 border-primary text-primary focus:ring-primary"
                            />
                            <span className="flex-1 text-[10px] font-black text-foreground uppercase tracking-wider">{type}</span>
                            {workDetails[type].enabled && (
                              <input 
                                type="text"
                                placeholder="Qty"
                                value={workDetails[type].quantity}
                                onChange={(e) => handleWorkDetailChange(type, "quantity", e.target.value)}
                                className="w-12 px-2 py-1 bg-secondary rounded-md text-[10px] font-black border-none outline-none focus:ring-2 focus:ring-primary/20"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Additional Instructions (Optional)</label>
                    <textarea 
                      placeholder="Enter any additional instructions for students..."
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase hover:opacity-90 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                    {isEditing ? "Update & Notify" : "Submit & Notify"}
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
