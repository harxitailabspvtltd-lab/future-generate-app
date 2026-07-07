"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MessageSquare, Plus, CheckCircle2, Clock, X, Send, Loader2, User, AlertCircle, ChevronRight, Layers } from "lucide-react"
import { useAuthStore, useComplaintStore, useTimetableStore, useTeacherStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"

export default function PortalComplaintsPage() {
  const { user } = useAuthStore()
  const { complaints, isLoading, fetchComplaints, addComplaint, subscribe } = useComplaintStore()
  const { teachers, fetchTeachers } = useTeacherStore()

  const [showModal, setShowModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [studentId, setStudentId] = useState<string | null>(null)
  const [principalId, setPrincipalId] = useState<string | null>(null)
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null)

  // Form State
  const [formData, setFormData] = useState({
    target_role: "principal" as "principal" | "teacher",
    target_id: "",
    subject: "",
    message: "",
    category: "Academic"
  })

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchComplaints(user.schoolId, undefined, user.id)
      const unsub = subscribe(user.schoolId, undefined, user.id)
      
      const getStudent = async () => {
        const [{ data }, { data: principal }] = await Promise.all([
          supabase.from('students').select('id, class_id').eq('profile_id', user.id).maybeSingle(),
          supabase.from('profiles').select('id').eq('school_id', user.schoolId).eq('role', 'principal').maybeSingle()
        ])
        if (data) {
          setStudentId(data.id)
          fetchTeachers(user.schoolId)
        }
        if (principal?.id) setPrincipalId(principal.id)
      }
      getStudent()
      
      return () => unsub()
    }
  }, [user, fetchComplaints, subscribe, fetchTeachers])

  const [assignedTeachers, setAssignedTeachers] = useState<any[]>([])
  
  useEffect(() => {
    const filterTeachers = async () => {
        if (!user?.schoolId || !user?.id) return
        const { data: stud } = await supabase.from('students').select('class_id').eq('profile_id', user.id).maybeSingle()
        if (stud) {
            const { data: tt } = await supabase.from('timetables').select('teacher_id').eq('school_id', user.schoolId).eq('class_id', stud.class_id)
            if (tt) {
                const tIds = Array.from(new Set(tt.map(t => t.teacher_id).filter(Boolean)))
                setAssignedTeachers(teachers.filter(t => tIds.includes(t.id)))
            }
        }
    }
    if (teachers.length > 0) filterTeachers()
  }, [teachers, user])

  const openDetails = (c: any) => {
    setSelectedComplaint(c)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !user?.id) return

    if (formData.target_role === 'teacher' && !formData.target_id) {
        toast.error("Please select a teacher")
        return
    }

    setIsSubmitting(true)
    
    const success = await addComplaint({
      school_id: user.schoolId,
      profile_id: user.id,
      student_id: studentId || undefined,
      ...formData,
      target_id: formData.target_role === 'teacher' ? formData.target_id : principalId || undefined,
      status: 'pending'
    })

    if (success) {
      toast.success("Complaint filed successfully")
      setShowModal(false)
      setFormData({ target_role: "principal", target_id: "", subject: "", message: "", category: "Academic" })
    } else {
      toast.error("Failed to file complaint")
    }
    setIsSubmitting(false)
  }

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Complaints & Feedback</h1>
            <p className="text-sm text-muted-foreground font-medium">Direct communication with Teachers and Principal</p>
          </div>
          <button 
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase hover:opacity-90 transition-all shadow-lg shadow-primary/20"
          >
            <Plus size={18} /> File New Complaint
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
          ) : complaints.length === 0 ? (
            <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl">
              <MessageSquare size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
              <p className="text-muted-foreground font-bold italic">No complaints filed yet.</p>
            </div>
          ) : complaints.map((c) => (
            <Card key={c.id} className="group hover:border-primary/50 transition-all border-2 border-border/40 shadow-none hover:shadow-xl hover:shadow-primary/5">
              <CardContent className="p-5">
                <div className="flex justify-between items-start mb-4">
                  <div className={`p-2.5 rounded-xl ${c.status === 'resolved' ? 'bg-emerald-100 text-emerald-600' : 'bg-orange-100 text-orange-600'}`}>
                    <MessageSquare size={20} />
                  </div>
                  <span className={`text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider ${
                    c.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'
                  }`}>
                    {c.status}
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-foreground group-hover:text-primary transition-colors line-clamp-1">{c.subject}</h3>
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mt-1">
                    To: {c.target_name || c.target_role} • {c.category}
                  </p>
                  
                  <p className="mt-4 text-xs text-foreground font-medium line-clamp-2 min-h-[2.5rem]">
                    {c.message}
                  </p>

                  <div className="mt-4 pt-4 border-t border-dashed flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase">
                      <Clock size={12} />
                      {new Date(c.created_at).toLocaleDateString()}
                    </div>
                    <button 
                      onClick={() => openDetails(c)}
                      className="text-[10px] font-black text-primary uppercase hover:underline flex items-center gap-1"
                    >
                      Details <ChevronRight size={12} />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Details Modal */}
        {selectedComplaint && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg border-2 border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card p-6">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedComplaint.subject}</CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Status: {selectedComplaint.status}</p>
                </div>
                <button onClick={() => setSelectedComplaint(null)} className="p-2 hover:bg-secondary rounded-lg transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-6 overflow-y-auto space-y-6">
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Your Message</p>
                  <div className="p-4 bg-secondary/20 rounded-2xl border-2 border-border/50">
                    <p className="text-sm text-foreground font-medium leading-relaxed">{selectedComplaint.message}</p>
                  </div>
                </div>

                {selectedComplaint.status === 'resolved' && (
                  <div className="space-y-2 animate-in slide-in-from-top-2">
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Teacher/Principal Feedback</p>
                    <div className="p-4 bg-emerald-50 rounded-2xl border-2 border-emerald-100">
                      <p className="text-sm text-emerald-900 font-bold italic">"{selectedComplaint.resolution_message}"</p>
                      <p className="text-[8px] font-black text-emerald-600 mt-2 uppercase text-right">Resolved on {new Date(selectedComplaint.resolved_at).toLocaleString()}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* New Complaint Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-lg border-2 border-border shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">File New Complaint</CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Direct feedback will be marked as pending</p>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-secondary rounded-lg transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Directed To</label>
                      <select 
                        value={formData.target_role}
                        onChange={(e) => setFormData({ ...formData, target_role: e.target.value as any, target_id: "" })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      >
                        <option value="principal">Principal</option>
                        <option value="teacher">Subject Teacher</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Category</label>
                      <select 
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      >
                        <option value="Academic">Academic</option>
                        <option value="Behavioral">Behavioral</option>
                        <option value="Facilities">Facilities</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  {formData.target_role === 'teacher' && (
                    <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select Teacher</label>
                      <select 
                        required
                        value={formData.target_id}
                        onChange={(e) => setFormData({ ...formData, target_id: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                      >
                        <option value="">Choose Teacher...</option>
                        {assignedTeachers.map(t => (
                          <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Subject</label>
                    <input 
                      required
                      type="text"
                      placeholder="Summary of your concern"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Detailed Description</label>
                    <textarea 
                      required
                      placeholder="Please provide details about the issue..."
                      rows={4}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-sm font-black uppercase hover:opacity-90 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                    Submit Complaint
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
