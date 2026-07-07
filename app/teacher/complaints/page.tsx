"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MessageSquare, CheckCircle2, Clock, X, Send, Loader2, User, ChevronRight, Phone, MapPin, GraduationCap, Layers } from "lucide-react"
import { useAuthStore, useComplaintStore } from "@/lib/store"
import { toast } from "sonner"

export default function TeacherComplaintsPage() {
  const { user } = useAuthStore()
  const { complaints, isLoading, fetchComplaints, resolveComplaint, subscribe } = useComplaintStore()
  
  const [filter, setFilter] = useState("all")
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null)
  const [showResolveModal, setShowResolveModal] = useState(false)
  const [resolutionMessage, setResolutionMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchComplaints(user.schoolId, user.id)
      const unsub = subscribe(user.schoolId, user.id)
      return () => unsub()
    }
  }, [user, fetchComplaints, subscribe])

  const filtered = filter === "all" ? complaints : complaints.filter((c) => c.status === filter)

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedComplaint) return
    
    setIsSubmitting(true)
    const success = await resolveComplaint(selectedComplaint.id, resolutionMessage)
    if (success) {
      setShowResolveModal(false)
      setSelectedComplaint(null)
      setResolutionMessage("")
    }
    setIsSubmitting(false)
  }

  const openDetails = (c: any) => {
    setSelectedComplaint(c)
  }

  const statusColors: any = {
    pending: "bg-orange-100 text-orange-700",
    resolved: "bg-emerald-100 text-emerald-700",
    open: "bg-blue-100 text-blue-700",
    "in-progress": "bg-purple-100 text-purple-700"
  }

  return (
    <DashboardLayout role="teacher">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">My Complaints</h1>
            <p className="text-sm text-muted-foreground font-medium">Feedback and concerns from parents regarding your classes</p>
          </div>
          <div className="flex items-center gap-2 bg-card border-2 border-border p-1 rounded-xl">
            {["all", "pending", "resolved"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filter === f ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
          ) : complaints.length === 0 ? (
            <div className="col-span-full py-20 text-center border-2 border-dashed rounded-2xl opacity-50">
              <MessageSquare size={48} className="mx-auto text-muted-foreground mb-4" />
              <p className="font-bold italic">No complaints received yet.</p>
            </div>
          ) : filtered.map((c) => (
            <Card key={c.id} className="group border-2 border-border/40 shadow-none hover:border-primary/30 transition-all flex flex-col">
              <CardContent className="p-5 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden border border-white shadow-inner ${statusColors[c.status]}`}>
                    {c.from_avatar ? (
                      <img src={c.from_avatar} alt={c.from_name} className="w-full h-full object-cover" />
                    ) : (
                      <MessageSquare size={20} />
                    )}
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${statusColors[c.status]}`}>
                    {c.status}
                  </span>
                </div>
                
                <div className="flex-1">
                  <h3 className="font-black text-foreground group-hover:text-primary transition-colors line-clamp-1">{c.subject}</h3>
                  
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase">
                      <div className="w-4 h-4 rounded-full overflow-hidden border border-primary/20 bg-primary/10 flex items-center justify-center">
                        {c.from_avatar ? <img src={c.from_avatar} className="w-full h-full object-cover" /> : <User size={10} className="text-primary" />}
                      </div>
                      Parent: <span className="text-foreground">{c.from_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase">
                      <div className="w-4 h-4 rounded-full overflow-hidden border border-primary/20 bg-primary/10 flex items-center justify-center">
                        {c.student_photo ? <img src={c.student_photo} className="w-full h-full object-cover" /> : <GraduationCap size={10} className="text-primary" />}
                      </div>
                      Student: <span className="text-foreground">{c.student_name} (Class {c.student_class})</span>
                    </div>
                  </div>
                  
                  <p className="mt-4 text-xs text-foreground font-medium line-clamp-2 min-h-[2.5rem] bg-secondary/20 p-2 rounded-lg">
                    {c.message}
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-dashed flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[10px] font-black text-muted-foreground uppercase">
                    <Clock size={12} />
                    {new Date(c.created_at).toLocaleDateString()}
                  </div>
                  <button 
                    onClick={() => openDetails(c)}
                    className="text-[10px] font-black text-primary uppercase hover:underline flex items-center gap-1"
                  >
                    View & Resolve <ChevronRight size={12} />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Complaint Details & Resolution Modal */}
        {selectedComplaint && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-2xl border-2 border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card p-6">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedComplaint.subject}</CardTitle>
                </div>                <button onClick={() => setSelectedComplaint(null)} className="p-2 hover:bg-secondary rounded-lg transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-0 overflow-y-auto">
                <div className="p-6 space-y-6">
                  {/* Context Section */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center border border-primary/20 shrink-0">
                        {selectedComplaint.from_avatar ? (
                          <img src={selectedComplaint.from_avatar} alt={selectedComplaint.from_name} className="w-full h-full object-cover" />
                        ) : (
                          <User size={24} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-3">Parent Information</p>
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-foreground">
                            {selectedComplaint.from_name}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground">
                            <Phone size={10} /> {selectedComplaint.from_phone}
                          </div>
                          <div className="flex items-start gap-2 text-[10px] font-bold text-muted-foreground">
                            <MapPin size={10} className="mt-0.5" /> {selectedComplaint.from_address}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center border border-primary/20 shrink-0">
                        {selectedComplaint.student_photo ? (
                          <img src={selectedComplaint.student_photo} alt={selectedComplaint.student_name} className="w-full h-full object-cover" />
                        ) : (
                          <GraduationCap size={24} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-3">Student Information</p>
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-foreground">
                            {selectedComplaint.student_name}
                          </div>
                          <div className="text-[10px] font-bold text-muted-foreground">
                            Class {selectedComplaint.student_class}
                          </div>
                          <div className="text-[10px] font-bold text-muted-foreground">
                            Filed on {new Date(selectedComplaint.created_at).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Parent's Message</p>
                    <div className="p-4 bg-primary/5 rounded-2xl border-2 border-primary/10">
                      <p className="text-sm text-foreground font-medium leading-relaxed">{selectedComplaint.message}</p>
                    </div>
                  </div>

                  {selectedComplaint.status === 'resolved' ? (
                    <div className="space-y-2 animate-in slide-in-from-top-2">
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Resolution Solution</p>
                      <div className="p-4 bg-emerald-50 rounded-2xl border-2 border-emerald-100">
                        <p className="text-sm text-emerald-900 font-bold italic leading-relaxed">"{selectedComplaint.resolution_message}"</p>
                        <p className="text-[8px] font-black text-emerald-600 mt-2 uppercase tracking-widest text-right">Resolved on {new Date(selectedComplaint.resolved_at).toLocaleString()}</p>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleResolve} className="space-y-4 pt-4 border-t border-dashed">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Your Resolution / Solution <span className="text-red-500">*</span></label>
                        <textarea 
                          required
                          placeholder="Explain how you resolved this concern..."
                          rows={4}
                          value={resolutionMessage}
                          onChange={(e) => setResolutionMessage(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all resize-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting || !resolutionMessage.trim()}
                        className="w-full py-4 rounded-xl bg-emerald-600 text-white text-sm font-black uppercase hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <CheckCircle2 size={20} />}
                        Confirm Resolution & Notify Parent
                      </button>
                    </form>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
